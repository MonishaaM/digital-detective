from dataclasses import dataclass
from typing import Any, Dict, List
from app.analyzers.models import AnalyzerFinding
from app.engine.correlator import CorrelationRecord

ENGINE_VERSION = "1.0.0-deterministic"

SEVERITY_WEIGHTS: Dict[str, int] = {
    "critical": 40,
    "high": 25,
    "medium": 12,
    "low": 5,
    "info": 1,
}


@dataclass
class RiskAssessmentResult:
    engine_version: str
    numeric_score: int
    risk_level: str
    score_breakdown: Dict[str, Any]


def classify_risk_level(score: int) -> str:
    if score >= 75:
        return "CRITICAL"
    if score >= 50:
        return "HIGH"
    if score >= 25:
        return "MODERATE"
    return "LOW"


def calculate_deterministic_risk(
    findings: List[AnalyzerFinding],
    correlations: List[CorrelationRecord],
) -> RiskAssessmentResult:
    severity_counts = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0}
    finding_contributions: List[Dict[str, Any]] = []
    raw_finding_points = 0

    # Deduplicate identical finding codes per evidence item so scores remain deterministic and fair
    seen_codes: set[tuple[str, tuple[str, ...]]] = set()
    for f in findings:
        sev = f.severity.lower() if f.severity.lower() in SEVERITY_WEIGHTS else "info"
        dedup_key = (f.finding_code, tuple(sorted(f.evidence_refs)))
        if dedup_key in seen_codes:
            continue
        seen_codes.add(dedup_key)

        base_weight = SEVERITY_WEIGHTS[sev]
        weighted_pts = max(1, round(base_weight * max(0.5, min(1.0, f.confidence)))) if base_weight > 1 else 1
        severity_counts[sev] += 1
        raw_finding_points += weighted_pts
        finding_contributions.append(
            {
                "finding_code": f.finding_code,
                "severity": sev,
                "title": f.title,
                "confidence": f.confidence,
                "points_added": weighted_pts,
            }
        )

    cross_ev_corrs = [c for c in correlations if c.relation_type == "cross_evidence_shared_ioc"]
    correlation_bonus = min(20, len(cross_ev_corrs) * 8)

    total_score = min(100, raw_finding_points + correlation_bonus)
    risk_level = classify_risk_level(total_score)

    breakdown = {
        "engine_version": ENGINE_VERSION,
        "severity_counts": severity_counts,
        "raw_finding_points": raw_finding_points,
        "cross_evidence_correlations": len(cross_ev_corrs),
        "correlation_bonus_points": correlation_bonus,
        "capped_total_score": total_score,
        "contributions": finding_contributions,
    }

    return RiskAssessmentResult(
        engine_version=ENGINE_VERSION,
        numeric_score=total_score,
        risk_level=risk_level,
        score_breakdown=breakdown,
    )