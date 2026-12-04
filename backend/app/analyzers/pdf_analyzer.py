from io import BytesIO
from pathlib import Path
import re
from pypdf import PdfReader
from app.analyzers.models import AnalyzerFinding, AnalyzerOutput, ExtractedSignal

URL_PATTERN = re.compile(r"https?://[^\s<>\"'()\x00-\x1f]+", re.IGNORECASE)
EMAIL_PATTERN = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")

SUSPICIOUS_PDF_TOKENS = {
    b"/JavaScript": ("PDF_EMBEDDED_JAVASCRIPT", "critical", "Embedded JavaScript action (/JavaScript) found in PDF"),
    b"/JS": ("PDF_SHORT_JS_ACTION", "high", "Short-form JavaScript trigger (/JS) found in PDF"),
    b"/OpenAction": ("PDF_AUTO_OPEN_ACTION", "high", "Automatic execution trigger (/OpenAction) on document open"),
    b"/AA": ("PDF_ADDITIONAL_ACTIONS", "high", "Additional automatic page/document actions (/AA) present"),
    b"/Launch": ("PDF_EXTERNAL_LAUNCH_ACTION", "critical", "External application launch action (/Launch) detected"),
    b"/EmbeddedFile": ("PDF_EMBEDDED_FILE_STREAM", "medium", "Embedded file attachment stream (/EmbeddedFile) detected"),
}


def analyze_pdf_file(file_path: Path, evidence_id: str) -> AnalyzerOutput:
    out = AnalyzerOutput(analyzer_name="pdf_analyzer")
    raw_bytes = file_path.read_bytes()

    # 1. Raw PDF structure keyword scan
    for token, (code, severity, title) in SUSPICIOUS_PDF_TOKENS.items():
        if token in raw_bytes:
            out.findings.append(
                AnalyzerFinding(
                    finding_code=code,
                    category="document_malware",
                    severity=severity,
                    title=title,
                    description=f"Raw PDF object stream contains '{token.decode('ascii')}', which can execute code or launch external payloads when opened.",
                    detection_method="PDF raw object dictionary byte scan",
                    confidence=0.95,
                    recommendation="Inspect the PDF in an isolated sandbox and disable JavaScript in PDF readers.",
                    limitations="Some interactive enterprise PDF forms legitimately use /OpenAction or /JS.",
                    evidence_refs=[evidence_id],
                )
            )

    extracted_urls: set[str] = set()
    extracted_emails: set[str] = set()

    # 2. Raw byte-stream IOC scan (catches URLs/emails even in malformed/obfuscated PDFs)
    raw_latin = raw_bytes.decode("latin-1", errors="ignore")
    for u in URL_PATTERN.findall(raw_latin):
        extracted_urls.add(u.rstrip(".,;)"))
    for em in EMAIL_PATTERN.findall(raw_latin):
        extracted_emails.add(em.lower())

    # 3. Metadata & text/URI extraction via pypdf
    try:
        reader = PdfReader(BytesIO(raw_bytes), strict=False)
        meta = reader.metadata or {}
        producer = str(meta.get("/Producer", "") or "")
        creator = str(meta.get("/Creator", "") or "")
        creation_date = str(meta.get("/CreationDate", "") or "")
        mod_date = str(meta.get("/ModDate", "") or "")

        out.telemetry["page_count"] = len(reader.pages)
        out.telemetry["producer"] = producer
        out.telemetry["creator"] = creator

        if creation_date and mod_date and creation_date != mod_date:
            out.findings.append(
                AnalyzerFinding(
                    finding_code="PDF_MODIFIED_AFTER_CREATION",
                    category="document_integrity",
                    severity="low",
                    title="PDF modification timestamp differs from creation timestamp",
                    description=f"CreationDate ({creation_date}) differs from ModDate ({mod_date}), indicating post-creation edits.",
                    detection_method="PDF XMP/Info dictionary timestamp comparison",
                    confidence=0.90,
                    recommendation="Verify whether document edits were authorized.",
                    limitations="Re-saving a PDF in viewer software updates ModDate.",
                    evidence_refs=[evidence_id],
                )
            )

        for page in reader.pages[:25]:
            text = page.extract_text() or ""
            for u in URL_PATTERN.findall(text):
                extracted_urls.add(u.rstrip(".,;)"))
            for em in EMAIL_PATTERN.findall(text):
                extracted_emails.add(em.lower())

            annots = page.get("/Annots")
            if annots:
                for annot_ref in annots:
                    annot_obj = annot_ref.get_object()
                    action = annot_obj.get("/A")
                    if action and "/URI" in action:
                        uri_val = str(action["/URI"]).strip()
                        if uri_val:
                            extracted_urls.add(uri_val)
    except Exception as exc:
        out.findings.append(
            AnalyzerFinding(
                finding_code="PDF_STRUCTURAL_PARSE_ANOMALY",
                category="document_integrity",
                severity="medium",
                title="Non-standard or malformed PDF cross-reference structure",
                description=f"Strict PDF structure parsing encountered an anomaly: {exc}",
                detection_method="pypdf structural parser",
                confidence=0.85,
                recommendation="Treat structurally malformed PDFs with caution as evasions often corrupt xref tables.",
                limitations="Older third-party PDF generators occasionally emit non-compliant headers.",
                evidence_refs=[evidence_id],
            )
        )

    for url_val in sorted(extracted_urls)[:30]:
        out.signals.append(
            ExtractedSignal(
                signal_type="url",
                normalized_value=url_val,
                source_analyzer="pdf_analyzer",
                confidence=0.95,
                explanation="Hyperlink or URL extracted from PDF text, annotation, or object stream.",
            )
        )

    for email_val in sorted(extracted_emails)[:20]:
        out.signals.append(
            ExtractedSignal(
                signal_type="email",
                normalized_value=email_val,
                source_analyzer="pdf_analyzer",
                confidence=0.92,
                explanation="Email address extracted from PDF text or object stream.",
            )
        )

    if extracted_urls:
        out.findings.append(
            AnalyzerFinding(
                finding_code="PDF_CONTAINS_EXTERNAL_LINKS",
                category="phishing_lure",
                severity="info",
                title=f"Extracted {len(extracted_urls)} external URL(s) from PDF",
                description="Embedded links in PDFs are frequently used in invoice and credential-phishing lures.",
                detection_method="PDF annotation, text & raw stream regex extraction",
                confidence=0.95,
                recommendation="Review correlated URL analyzer findings for each extracted link.",
                limitations="Legitimate reports and brochures contain reference URLs.",
                evidence_refs=[evidence_id],
            )
        )

    return out