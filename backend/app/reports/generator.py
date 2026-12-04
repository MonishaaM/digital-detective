from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
from typing import Any, Dict
import uuid
from app.core.config import settings
from app.core.database import get_db_cursor


def fetch_full_case_dossier(investigation_id: str, user_id: str) -> Dict[str, Any] | None:
    with get_db_cursor() as cursor:
        cursor.execute(
            "SELECT * FROM investigations WHERE id = %s AND user_id = %s LIMIT 1",
            (investigation_id, user_id),
        )
        inv = cursor.fetchone()
        if not inv:
            return None

        cursor.execute(
            """
            SELECT e.*, h.sha256_hex, h.verified_at
            FROM evidence_items e
            LEFT JOIN evidence_hashes h ON h.evidence_id = e.id
            WHERE e.investigation_id = %s AND e.user_id = %s
            ORDER BY e.uploaded_at ASC
            """,
            (investigation_id, user_id),
        )
        evidence = list(cursor.fetchall())

        cursor.execute("SELECT * FROM signals WHERE investigation_id = %s ORDER BY created_at ASC", (investigation_id,))
        signals = list(cursor.fetchall())

        cursor.execute("SELECT * FROM correlations WHERE investigation_id = %s ORDER BY created_at ASC", (investigation_id,))
        correlations = list(cursor.fetchall())

        cursor.execute("SELECT * FROM findings WHERE investigation_id = %s ORDER BY created_at ASC", (investigation_id,))
        findings = list(cursor.fetchall())

        cursor.execute("SELECT * FROM risk_assessments WHERE investigation_id = %s LIMIT 1", (investigation_id,))
        risk = cursor.fetchone()

        cursor.execute(
            "SELECT * FROM audit_events WHERE investigation_id = %s ORDER BY created_at ASC",
            (investigation_id,),
        )
        audits = list(cursor.fetchall())

    def _clean(obj: Any) -> Any:
        if isinstance(obj, dict):
            return {
                k: (json.loads(v) if isinstance(v, str) and k.endswith("_json") else _clean(v))
                for k, v in obj.items()
            }
        if isinstance(obj, list):
            return [_clean(i) for i in obj]
        if hasattr(obj, "isoformat"):
            return obj.isoformat()
        if hasattr(obj, "__float__") and not isinstance(obj, (int, float, bool)):
            return float(obj)
        return obj

    return _clean(
        {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "platform": settings.APP_NAME,
            "investigation": inv,
            "risk_assessment": risk,
            "evidence": evidence,
            "signals": signals,
            "correlations": correlations,
            "findings": findings,
            "audit_trail": audits,
        }
    )


def generate_markdown_report(dossier: Dict[str, Any]) -> str:
    inv = dossier["investigation"]
    risk = dossier.get("risk_assessment") or {}
    lines = [
        f"# Digital Forensic Investigation Report: {inv['title']}",
        "",
        f"- **Case ID:** `{inv['id']}`",
        f"- **Case Type:** `{inv['case_type']}`",
        f"- **Status:** `{inv['status']}`",
        f"- **Generated (UTC):** `{dossier['generated_at']}`",
        f"- **Deterministic Risk Score:** **{risk.get('numeric_score', 'N/A')} / 100 ({risk.get('risk_level', 'UNASSESSED')})**",
        f"- **Engine Version:** `{risk.get('engine_version', 'N/A')}`",
        "",
        "## 1. Chain of Custody & Evidence Inventory",
        "",
        "| Evidence ID | Type | Filename / URL | MIME | SHA-256 Digest |",
        "|---|---|---|---|---|",
    ]
    for ev in dossier.get("evidence", []):
        target = ev.get("raw_url") or ev.get("original_filename") or "N/A"
        lines.append(
            f"| `{ev['id'][:8]}...` | `{ev['evidence_type']}` | `{target}` | `{ev.get('mime_type')}` | `{ev.get('sha256_hex')}` |"
        )

    lines.extend(["", "## 2. Deterministic Findings", ""])
    if not dossier.get("findings"):
        lines.append("_No technical anomalies detected._")
    else:
        for idx, f in enumerate(dossier["findings"], start=1):
            lines.extend(
                [
                    f"### {idx}. [{f['severity'].upper()}] {f['title']} (`{f['finding_code']}`)",
                    f"- **Category:** `{f['category']}` | **Confidence:** `{f['confidence']}`",
                    f"- **Detection Method:** {f['detection_method']}",
                    f"- **Analysis:** {f['description']}",
                    f"- **Recommendation:** {f['recommendation']}",
                    f"- **Limitations:** {f['limitations']}",
                    "",
                ]
            )

    lines.extend(["## 3. Cross-Evidence Signal Correlations", ""])
    if not dossier.get("correlations"):
        lines.append("_No cross-evidence indicator overlaps observed._")
    else:
        for c in dossier["correlations"]:
            lines.append(f"- **`{c['shared_indicator']}`** ({c['relation_type']}): {c['explanation']}")

    lines.extend(["", "## 4. Extracted Indicators of Compromise (Signals)", ""])
    for s in dossier.get("signals", []):
        lines.append(f"- `[{s['signal_type']}]` `{s['normalized_value']}` _(via {s['source_analyzer']})_")

    return "\n".join(lines) + "\n"


def export_investigation_report(
    investigation_id: str,
    user_id: str,
    fmt: str = "markdown",
) -> Dict[str, Any]:
    dossier = fetch_full_case_dossier(investigation_id=investigation_id, user_id=user_id)
    if not dossier:
        raise KeyError("Investigation not found.")

    reports_dir = Path(settings.REPORT_STORAGE_DIR).resolve()
    reports_dir.mkdir(parents=True, exist_ok=True)

    report_id = str(uuid.uuid4())
    if fmt == "json":
        content_bytes = json.dumps(dossier, indent=2).encode("utf-8")
        filename = f"case_{investigation_id[:8]}_{report_id[:8]}.json"
    else:
        fmt = "markdown"
        content_bytes = generate_markdown_report(dossier).encode("utf-8")
        filename = f"case_{investigation_id[:8]}_{report_id[:8]}.md"

    target_path = (reports_dir / filename).resolve()
    if not target_path.is_relative_to(reports_dir):
        raise ValueError("Unsafe report output path.")

    target_path.write_bytes(content_bytes)
    sha256_hex = hashlib.sha256(content_bytes).hexdigest()

    with get_db_cursor() as cursor:
        cursor.execute(
            """
            INSERT INTO reports (id, investigation_id, format, file_rel_path, sha256_hex)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (report_id, investigation_id, fmt, filename, sha256_hex),
        )

    return {
        "report_id": report_id,
        "investigation_id": investigation_id,
        "format": fmt,
        "filename": filename,
        "file_path": str(target_path),
        "sha256_hex": sha256_hex,
        "content": content_bytes.decode("utf-8"),
    }