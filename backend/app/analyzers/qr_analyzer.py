from pathlib import Path
import re
from app.analyzers.models import AnalyzerFinding, AnalyzerOutput, ExtractedSignal

URI_SCHEME_RE = re.compile(r"^(https?|upi|javascript|data|wifi|tel|smsto|mailto):", re.IGNORECASE)
EMBEDDED_URL_RE = re.compile(r"https?://[^\s<>\"'()\\x00-\\x1f]+", re.IGNORECASE)


def analyze_qr_payload(payload: str, evidence_id: str) -> AnalyzerOutput:
    out = AnalyzerOutput(analyzer_name="qr_analyzer")
    clean_payload = payload.strip()
    if not clean_payload:
        return out

    out.signals.append(
        ExtractedSignal(
            signal_type="qr_payload",
            normalized_value=clean_payload,
            source_analyzer="qr_analyzer",
            confidence=1.0,
            explanation="Decoded QR code payload extracted for URI and social-engineering analysis.",
        )
    )

    lower = clean_payload.lower()
    if lower.startswith("upi://pay"):
        out.findings.append(
            AnalyzerFinding(
                finding_code="QR_PAYMENT_UPI_REQUEST",
                category="payment_fraud",
                severity="high",
                title="Payment collect/transfer URI encoded in QR code (UPI)",
                description="QR code initiates a direct financial payment request. Fraudsters frequently disguise payment QR codes as 'receive money' or refund codes.",
                detection_method="UPI URI scheme parser",
                confidence=0.98,
                recommendation="Never scan a QR code to receive funds; verify the payee VPA independently.",
                limitations="Used legitimately by verified merchants at point-of-sale.",
                evidence_refs=[evidence_id],
            )
        )
    elif lower.startswith(("javascript:", "data:")):
        out.findings.append(
            AnalyzerFinding(
                finding_code="QR_EXECUTABLE_DATA_URI",
                category="code_injection",
                severity="critical",
                title="Executable JavaScript or Data URI encoded in QR code",
                description="The QR payload uses an inline script or data URI designed to execute client-side code.",
                detection_method="URI scheme security filter",
                confidence=1.0,
                recommendation="Do not open this QR payload in any browser or webview.",
                limitations="No legitimate consumer QR code uses javascript: URIs.",
                evidence_refs=[evidence_id],
            )
        )
    elif lower.startswith(("http://", "https://")):
        out.signals.append(
            ExtractedSignal(
                signal_type="url",
                normalized_value=clean_payload,
                source_analyzer="qr_analyzer",
                confidence=1.0,
                explanation="HTTP/HTTPS URL extracted from QR payload for downstream URL intelligence analysis.",
            )
        )
        out.findings.append(
            AnalyzerFinding(
                finding_code="QR_EXTERNAL_URL_REDIRECT",
                category="quishing",
                severity="low",
                title="QR code encodes an external web URL (Quishing vector)",
                description="QR codes hide the destination URL until scanned, bypassing email link previews.",
                detection_method="QR HTTP/HTTPS URI detection",
                confidence=0.95,
                recommendation="Inspect the correlated URL analysis findings before visiting.",
                limitations="Standard for legitimate restaurant menus, ticketing, and 2FA links.",
                evidence_refs=[evidence_id],
            )
        )

    return out


def _decode_qr_visually(file_path: Path) -> str | None:
    try:
        import cv2
        import numpy as np

        img = cv2.imread(str(file_path))
        if img is None:
            return None

        detector = cv2.QRCodeDetector()
        # Pass 1: direct decode
        data, _, _ = detector.detectAndDecode(img)
        if data and data.strip():
            return data.strip()

        # Pass 2: grayscale + Otsu threshold (handles low-contrast screenshots)
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
        data, _, _ = detector.detectAndDecode(thresh)
        if data and data.strip():
            return data.strip()

        # Pass 3: inverted grayscale (handles dark-mode QR screenshots)
        inv = cv2.bitwise_not(thresh)
        data, _, _ = detector.detectAndDecode(inv)
        if data and data.strip():
            return data.strip()

        # Pass 4: padded white quiet zone + 2x upscale (handles tightly cropped screenshots)
        padded = cv2.copyMakeBorder(thresh, 40, 40, 40, 40, cv2.BORDER_CONSTANT, value=255)
        upscaled = cv2.resize(padded, None, fx=2.0, fy=2.0, interpolation=cv2.INTER_NEAREST)
        data, _, _ = detector.detectAndDecode(upscaled)
        if data and data.strip():
            return data.strip()
    except Exception:
        return None
    return None


def analyze_qr_image_file(file_path: Path, evidence_id: str) -> AnalyzerOutput:
    decoded_payload = _decode_qr_visually(file_path)
    if decoded_payload:
        return analyze_qr_payload(decoded_payload, evidence_id=evidence_id)

    raw = file_path.read_bytes()
    # Fallback: scan embedded QR metadata / text markers for URI payloads
    ascii_runs = [m.decode("ascii", errors="ignore") for m in re.findall(rb"[ -~]{8,}", raw)]
    for run in ascii_runs:
        m = EMBEDDED_URL_RE.search(run)
        if m:
            return analyze_qr_payload(m.group(0), evidence_id=evidence_id)
        if URI_SCHEME_RE.match(run.strip()):
            return analyze_qr_payload(run.strip(), evidence_id=evidence_id)

    out = AnalyzerOutput(analyzer_name="qr_analyzer")
    out.findings.append(
        AnalyzerFinding(
            finding_code="QR_NO_EMBEDDED_PAYLOAD_METADATA",
            category="qr_forensics",
            severity="info",
            title="QR image ingested; no cleartext URI or decodable QR matrix detected",
            description="Neither visual QR matrix decoding nor binary metadata stream inspection extracted a payload. Ensure the image contains an unobstructed, high-contrast QR code.",
            detection_method="Visual OpenCV QR detector + binary stream scan",
            confidence=0.80,
            recommendation="Upload a clear, uncropped QR code image or submit the decoded QR URL directly as a URL specimen.",
            limitations="Heavily blurred, skewed, or stylized artistic QR codes may require manual extraction.",
            evidence_refs=[evidence_id],
        )
    )
    return out
