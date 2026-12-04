from dataclasses import dataclass, field
from typing import Any, Dict, List


@dataclass
class ExtractedSignal:
    signal_type: str
    normalized_value: str
    source_analyzer: str
    confidence: float
    explanation: str


@dataclass
class AnalyzerFinding:
    finding_code: str
    category: str
    severity: str  # info | low | medium | high | critical
    title: str
    description: str
    detection_method: str
    confidence: float
    recommendation: str
    limitations: str
    evidence_refs: List[str] = field(default_factory=list)


@dataclass
class AnalyzerOutput:
    analyzer_name: str
    signals: List[ExtractedSignal] = field(default_factory=list)
    findings: List[AnalyzerFinding] = field(default_factory=list)
    telemetry: Dict[str, Any] = field(default_factory=dict)