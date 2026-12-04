from datetime import datetime, timezone
import json
from typing import Any, Dict, List, Tuple
import uuid
from app.analyzers.image_analyzer import analyze_image_file
from app.analyzers.models import AnalyzerFinding, AnalyzerOutput, ExtractedSignal
from app.analyzers.pdf_analyzer import analyze_pdf_file
from app.analyzers.qr_analyzer import analyze_qr_image_file
from app.analyzers.url_analyzer import analyze_url
from app.core.database import get_db_cursor
from app.engine.correlator import correlate_signals, deduplicate_signals
from app.engine.risk_engine import calculate_deterministic_risk
from app.evidence.vault import resolve_safe_evidence_path
from app.repositories.investigation_repository import (
    list_investigation_evidence,
    update_investigation_stage,
)


def _record_execution(
    investigation_id: str,
    evidence_id: str | None,
    analyzer_name: str,
    status: str,
    started_at: datetime,
    error_detail: str | None = None,
) -> None:
    exec_id = str(uuid.uuid4())
    completed_at = datetime.now(timezone.utc)
    with get_db_cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO analysis_executions
                (id, investigation_id, evidence_id, analyzer_name, status, started_at, completed_at, error_detail)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                exec_id,
                investigation_id,
                evidence_id,
                analyzer_name,
                status,
                started_at.strftime("%Y-%m-%d %H:%M:%S"),
                completed_at.strftime("%Y-%m-%d %H:%M:%S"),
                error_detail,
            ),
        )


def run_investigation_pipeline(
    investigation_id: str,
    user_id: str,
    perform_live_dns: bool = True,
) -> Dict[str, Any]:
    evidence_items = list_investigation_evidence(investigation_id=investigation_id, user_id=user_id)
    if not evidence_items:
        raise ValueError("Cannot run analysis pipeline: no evidence attached to investigation.")

    update_investigation_stage(investigation_id, status="analyzing", current_stage="running_analyzers")

    # Clear prior run artifacts so re-running is idempotent and deterministic
    with get_db_cursor() as cursor:
        cursor.execute("DELETE FROM correlations WHERE investigation_id = %s", (investigation_id,))
        cursor.execute("DELETE FROM signals WHERE investigation_id = %s", (investigation_id,))
        cursor.execute("DELETE FROM findings WHERE investigation_id = %s", (investigation_id,))
        cursor.execute("DELETE FROM risk_assessments WHERE investigation_id = %s", (investigation_id,))

    all_outputs: List[Tuple[str, AnalyzerOutput]] = []
    cascaded_urls: List[Tuple[str, str]] = []

    for ev in evidence_items:
        ev_id = ev["id"]
        ev_type = ev["evidence_type"]
        started = datetime.now(timezone.utc)

        try:
            if ev_type == "url" and ev.get("raw_url"):
                out = analyze_url(ev["raw_url"], evidence_id=ev_id, perform_dns=perform_live_dns)
                all_outputs.append((ev_id, out))
                _record_execution(investigation_id, ev_id, out.analyzer_name, "completed", started)

            elif ev_type == "pdf" and ev.get("stored_rel_path"):
                path = resolve_safe_evidence_path(ev["stored_rel_path"])
                out = analyze_pdf_file(path, evidence_id=ev_id)
                all_outputs.append((ev_id, out))
                _record_execution(investigation_id, ev_id, out.analyzer_name, "completed", started)
                for s in out.signals:
                    if s.signal_type == "url":
                        cascaded_urls.append((ev_id, s.normalized_value))

            elif ev_type == "qr_image" and ev.get("stored_rel_path"):
                path = resolve_safe_evidence_path(ev["stored_rel_path"])
                qr_out = analyze_qr_image_file(path, evidence_id=ev_id)
                img_out = analyze_image_file(path, evidence_id=ev_id, is_screenshot=False)
                all_outputs.append((ev_id, qr_out))
                all_outputs.append((ev_id, img_out))
                _record_execution(investigation_id, ev_id, qr_out.analyzer_name, "completed", started)
                _record_execution(investigation_id, ev_id, img_out.analyzer_name, "completed", started)
                for s in qr_out.signals:
                    if s.signal_type == "url":
                        cascaded_urls.append((ev_id, s.normalized_value))

            elif ev_type in {"image", "screenshot"} and ev.get("stored_rel_path"):
                path = resolve_safe_evidence_path(ev["stored_rel_path"])
                out = analyze_image_file(path, evidence_id=ev_id, is_screenshot=(ev_type == "screenshot"))
                all_outputs.append((ev_id, out))
                _record_execution(investigation_id, ev_id, out.analyzer_name, "completed", started)
                for s in out.signals:
                    if s.signal_type == "url":
                        cascaded_urls.append((ev_id, s.normalized_value))
        except Exception as exc:
            _record_execution(investigation_id, ev_id, f"{ev_type}_analyzer", "failed", started, str(exc))
            raise

    # Cascade extracted URLs from PDFs/QR/Images into URL Analyzer (up to 10 unique URLs)
    seen_cascaded: set[str] = set()
    for src_ev_id, extracted_url in cascaded_urls:
        if extracted_url in seen_cascaded or len(seen_cascaded) >= 10:
            continue
        seen_cascaded.add(extracted_url)
        started = datetime.now(timezone.utc)
        url_out = analyze_url(extracted_url, evidence_id=src_ev_id, perform_dns=perform_live_dns)
        all_outputs.append((src_ev_id, url_out))
        _record_execution(investigation_id, src_ev_id, "url_analyzer_cascade", "completed", started)

    # Collect & deduplicate signals
    tagged_signals: List[Tuple[str, str, ExtractedSignal]] = []
    all_findings: List[AnalyzerFinding] = []
    for ev_id, output in all_outputs:
        all_findings.extend(output.findings)
        for sig in output.signals:
            tagged_signals.append((str(uuid.uuid4()), ev_id, sig))

    dedup_signals = deduplicate_signals(tagged_signals)
    correlations = correlate_signals(dedup_signals)
    risk_result = calculate_deterministic_risk(all_findings, correlations)

    # Persist signals, correlations, findings, and risk assessment
    risk_id = str(uuid.uuid4())
    with get_db_cursor() as cursor:
        for s in dedup_signals:
            cursor.execute(
                """
                INSERT INTO signals
                    (id, investigation_id, evidence_id, signal_type, normalized_value, source_analyzer, confidence, explanation)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    s.id,
                    investigation_id,
                    s.evidence_id,
                    s.signal_type,
                    s.normalized_value[:512],
                    s.source_analyzer,
                    s.confidence,
                    s.explanation,
                ),
            )

        for c in correlations:
            cursor.execute(
                """
                INSERT INTO correlations
                    (id, investigation_id, source_signal_id, target_signal_id, relation_type, shared_indicator, explanation)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    str(uuid.uuid4()),
                    investigation_id,
                    c.source_signal_id,
                    c.target_signal_id,
                    c.relation_type,
                    c.shared_indicator[:512],
                    c.explanation,
                ),
            )

        for f in all_findings:
            cursor.execute(
                """
                INSERT INTO findings
                    (id, investigation_id, finding_code, category, severity, title, description,
                     evidence_refs_json, detection_method, confidence, recommendation, limitations)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    str(uuid.uuid4()),
                    investigation_id,
                    f.finding_code,
                    f.category,
                    f.severity,
                    f.title[:255],
                    f.description,
                    json.dumps(f.evidence_refs),
                    f.detection_method[:128],
                    f.confidence,
                    f.recommendation,
                    f.limitations,
                ),
            )

        cursor.execute(
            """
            INSERT INTO risk_assessments
                (id, investigation_id, engine_version, numeric_score, risk_level, score_breakdown_json)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (
                risk_id,
                investigation_id,
                risk_result.engine_version,
                risk_result.numeric_score,
                risk_result.risk_level,
                json.dumps(risk_result.score_breakdown),
            ),
        )

    update_investigation_stage(investigation_id, status="completed", current_stage="risk_assessed")

    return {
        "investigation_id": investigation_id,
        "status": "completed",
        "signals_count": len(dedup_signals),
        "correlations_count": len(correlations),
        "findings_count": len(all_findings),
        "risk_assessment": {
            "id": risk_id,
            "engine_version": risk_result.engine_version,
            "numeric_score": risk_result.numeric_score,
            "risk_level": risk_result.risk_level,
            "score_breakdown": risk_result.score_breakdown,
        },
    }