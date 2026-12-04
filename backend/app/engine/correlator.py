from collections import defaultdict
from dataclasses import dataclass
from typing import Dict, List, Tuple
from urllib.parse import urlparse
from app.analyzers.models import ExtractedSignal


@dataclass
class SignalRecord:
    id: str
    evidence_id: str
    signal_type: str
    normalized_value: str
    source_analyzer: str
    confidence: float
    explanation: str


@dataclass
class CorrelationRecord:
    source_signal_id: str
    target_signal_id: str
    relation_type: str
    shared_indicator: str
    explanation: str


def normalize_signal_value(signal_type: str, raw_value: str) -> str:
    val = raw_value.strip()
    if signal_type in {"domain", "email", "ip_address"}:
        return val.lower().rstrip(".")
    if signal_type == "url":
        parsed = urlparse(val if "://" in val else f"http://{val}")
        host = (parsed.hostname or "").lower().rstrip(".")
        path = parsed.path or ""
        query = f"?{parsed.query}" if parsed.query else ""
        return f"{parsed.scheme.lower()}://{host}{path}{query}"
    return val


def deduplicate_signals(
    tagged_signals: List[Tuple[str, str, ExtractedSignal]]
) -> List[SignalRecord]:
    """Deduplicates (signal_id, evidence_id, ExtractedSignal) by (evidence_id, signal_type, normalized_value)."""
    seen: Dict[Tuple[str, str, str], SignalRecord] = {}
    for sig_id, ev_id, sig in tagged_signals:
        norm = normalize_signal_value(sig.signal_type, sig.normalized_value)
        key = (ev_id, sig.signal_type, norm)
        if key not in seen or sig.confidence > seen[key].confidence:
            seen[key] = SignalRecord(
                id=sig_id,
                evidence_id=ev_id,
                signal_type=sig.signal_type,
                normalized_value=norm,
                source_analyzer=sig.source_analyzer,
                confidence=sig.confidence,
                explanation=sig.explanation,
            )
    return list(seen.values())


def correlate_signals(signals: List[SignalRecord]) -> List[CorrelationRecord]:
    """Finds shared indicators across distinct evidence artifacts or analyzers."""
    by_indicator: Dict[Tuple[str, str], List[SignalRecord]] = defaultdict(list)
    for sig in signals:
        by_indicator[(sig.signal_type, sig.normalized_value)].append(sig)

    correlations: List[CorrelationRecord] = []
    for (sig_type, norm_val), group in by_indicator.items():
        if len(group) < 2:
            continue
        anchor = group[0]
        for peer in group[1:]:
            if anchor.evidence_id != peer.evidence_id:
                rel_type = "cross_evidence_shared_ioc"
                desc = (
                    f"Shared {sig_type} indicator '{norm_val}' independently observed across "
                    f"separate evidence items ({anchor.source_analyzer} and {peer.source_analyzer})."
                )
            elif anchor.source_analyzer != peer.source_analyzer:
                rel_type = "multi_analyzer_corroboration"
                desc = (
                    f"Indicator '{norm_val}' ({sig_type}) corroborated by both "
                    f"{anchor.source_analyzer} and {peer.source_analyzer}."
                )
            else:
                continue

            correlations.append(
                CorrelationRecord(
                    source_signal_id=anchor.id,
                    target_signal_id=peer.id,
                    relation_type=rel_type,
                    shared_indicator=norm_val,
                    explanation=desc,
                )
            )
    return correlations