from pathlib import Path
import tempfile
from app.analyzers.image_analyzer import analyze_image_file
from app.analyzers.pdf_analyzer import analyze_pdf_file
from app.analyzers.qr_analyzer import analyze_qr_payload
from app.analyzers.url_analyzer import analyze_url


def test_url_analyzer_ssrf_and_phishing_detection():
    # 1. SSRF loopback block
    ssrf_out = analyze_url("http://127.0.0.1:8080/admin", evidence_id="ev-1", perform_dns=False)
    codes = {f.finding_code for f in ssrf_out.findings}
    assert "URL_PRIVATE_OR_LOOPBACK_TARGET" in codes

    # 2. Brand lookalike + Punycode + HTTP + credential keyword
    phish_out = analyze_url("http://xn--paypa1-secure-login.xyz/verify", evidence_id="ev-2", perform_dns=False)
    phish_codes = {f.finding_code for f in phish_out.findings}
    assert "URL_IDN_PUNYCODE_HOMOGRAPH" in phish_codes
    assert "URL_HIGH_ABUSE_TLD" in phish_codes
    assert "URL_CREDENTIAL_LURE_KEYWORDS" in phish_codes


def test_pdf_analyzer_detects_embedded_javascript_and_urls():
    fake_pdf = (
        b"%PDF-1.7\n1 0 obj\n<< /Type /Catalog /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>\nendobj\n"
        b"2 0 obj\n(Visit http://evil-invoice-login.tk/pay now)\nendobj\n%%EOF"
    )
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        tmp.write(fake_pdf)
        tmp_path = Path(tmp.name)

    try:
        out = analyze_pdf_file(tmp_path, evidence_id="ev-pdf-1")
        codes = {f.finding_code for f in out.findings}
        assert "PDF_EMBEDDED_JAVASCRIPT" in codes
        assert "PDF_AUTO_OPEN_ACTION" in codes
        assert any(s.normalized_value == "http://evil-invoice-login.tk/pay" for s in out.signals)
    finally:
        tmp_path.unlink(missing_ok=True)


def test_image_analyzer_detects_trailing_payload_and_editor():
    png_with_trailer = (
        b"\x89PNG\r\n\x1a\n"
        b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
        b"\x00\x00\x00\x12tEXtSoftware\x00Adobe Photoshop"
        b"\x00\x00\x00\x00IEND\xaeB`\x82"
        b"HIDDEN_APPENDED_ARCHIVE_DATA"
    )
    with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
        tmp.write(png_with_trailer)
        tmp_path = Path(tmp.name)

    try:
        out = analyze_image_file(tmp_path, evidence_id="ev-img-1", is_screenshot=False)
        codes = {f.finding_code for f in out.findings}
        assert "IMG_EDITING_SOFTWARE_SIGNATURE" in codes
        assert "IMG_TRAILING_DATA_AFTER_EOF" in codes
    finally:
        tmp_path.unlink(missing_ok=True)


def test_qr_analyzer_detects_upi_and_url():
    upi_out = analyze_qr_payload("upi://pay?pa=scammer@upi&am=5000", evidence_id="ev-qr-1")
    assert any(f.finding_code == "QR_PAYMENT_UPI_REQUEST" for f in upi_out.findings)

    url_out = analyze_qr_payload("https://bit.ly/3xFakeLink", evidence_id="ev-qr-2")
    assert any(s.signal_type == "url" and s.normalized_value == "https://bit.ly/3xFakeLink" for s in url_out.signals)