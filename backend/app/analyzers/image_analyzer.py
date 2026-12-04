from pathlib import Path
import re
import struct
import zlib
from app.analyzers.models import AnalyzerFinding, AnalyzerOutput, ExtractedSignal

EDITING_TOOLS = ("photoshop", "gimp", "canva", "illustrator", "inkscape", "pixelmator", "affinity", "pillow")
URL_PATTERN = re.compile(r"https?://[^\s<>\"'()\\x00-\\x1f]+", re.IGNORECASE)


def _parse_png_chunks(data: bytes) -> dict:
    info = {"width": None, "height": None, "text_chunks": {}, "has_exif": False}
    pos = 8
    while pos + 8 <= len(data):
        length, chunk_type = struct.unpack(">I4s", data[pos : pos + 8])
        chunk_data = data[pos + 8 : pos + 8 + length]
        pos += 12 + length
        if chunk_type == b"IHDR" and len(chunk_data) >= 8:
            info["width"], info["height"] = struct.unpack(">II", chunk_data[:8])
        elif chunk_type == b"eXIf":
            info["has_exif"] = True
        elif chunk_type == b"tEXt" and b"\x00" in chunk_data:
            k, v = chunk_data.split(b"\x00", 1)
            info["text_chunks"][k.decode("latin-1", errors="ignore")] = v.decode("latin-1", errors="ignore")
        elif chunk_type == b"zTXt" and b"\x00" in chunk_data:
            k, rest = chunk_data.split(b"\x00", 1)
            if len(rest) > 1:
                try:
                    decompressed = zlib.decompress(rest[1:]).decode("latin-1", errors="ignore")
                    info["text_chunks"][k.decode("latin-1", errors="ignore")] = decompressed
                except Exception:
                    pass
        elif chunk_type == b"IEND":
            break
    return info


def _parse_jpeg_markers(data: bytes) -> dict:
    info = {"width": None, "height": None, "has_exif": False, "comments": []}
    pos = 2
    while pos + 4 <= len(data):
        if data[pos] != 0xFF:
            break
        marker = data[pos + 1]
        pos += 2
        if marker in (0xD8, 0xD9):
            continue
        if pos + 2 > len(data):
            break
        seg_len = struct.unpack(">H", data[pos : pos + 2])[0]
        seg_data = data[pos + 2 : pos + seg_len]
        pos += seg_len
        if marker == 0xE1 and seg_data.startswith(b"Exif\x00\x00"):
            info["has_exif"] = True
        elif marker == 0xFE:
            info["comments"].append(seg_data.decode("latin-1", errors="ignore"))
        elif marker in (0xC0, 0xC2) and len(seg_data) >= 5:
            info["height"], info["width"] = struct.unpack(">HH", seg_data[1:5])
    return info


def analyze_image_file(file_path: Path, evidence_id: str, is_screenshot: bool = False) -> AnalyzerOutput:
    out = AnalyzerOutput(analyzer_name="screenshot_analyzer" if is_screenshot else "image_analyzer")
    data = file_path.read_bytes()

    width, height, has_exif = None, None, False
    metadata_blob = ""

    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        png_info = _parse_png_chunks(data)
        width, height, has_exif = png_info["width"], png_info["height"], png_info["has_exif"]
        metadata_blob = " ".join(f"{k}:{v}" for k, v in png_info["text_chunks"].items())
        out.telemetry["text_chunks"] = png_info["text_chunks"]
    elif data.startswith(b"\xff\xd8\xff"):
        jpg_info = _parse_jpeg_markers(data)
        width, height, has_exif = jpg_info["width"], jpg_info["height"], jpg_info["has_exif"]
        metadata_blob = " ".join(jpg_info["comments"])

    out.telemetry["dimensions"] = {"width": width, "height": height}
    out.telemetry["has_exif"] = has_exif

    # Scan printable ASCII strings in metadata/trailer for editing software or embedded URLs
    printable_strings = " ".join(
        m.decode("ascii", errors="ignore") for m in re.findall(rb"[ -~]{6,}", data[:65536])
    )
    combined_meta = f"{metadata_blob} {printable_strings}".lower()

    detected_editors = [tool for tool in EDITING_TOOLS if tool in combined_meta]
    if detected_editors:
        out.findings.append(
            AnalyzerFinding(
                finding_code="IMG_EDITING_SOFTWARE_SIGNATURE",
                category="image_forensics",
                severity="medium",
                title=f"Graphics editing software signature found ({', '.join(detected_editors)})",
                description="File metadata contains software markers indicating post-capture editing or synthetic generation.",
                detection_method="Binary header & metadata chunk string inspection",
                confidence=0.90,
                recommendation="Cross-check visual details for compositing or tampered text.",
                limitations="Legitimate screenshots and resized graphics may also be saved through image editors.",
                evidence_refs=[evidence_id],
            )
        )

    if not is_screenshot and not has_exif:
        out.findings.append(
            AnalyzerFinding(
                finding_code="IMG_MISSING_CAMERA_EXIF",
                category="image_forensics",
                severity="low",
                title="No camera EXIF metadata present in image",
                description="Original camera photos normally include EXIF make/model/timestamp tags; their absence indicates stripping, re-encoding, or synthetic creation.",
                detection_method="EXIF APP1 / eXIf chunk inspection",
                confidence=0.85,
                recommendation="Request original unedited source media if chain-of-custody provenance is disputed.",
                limitations="Social media and messaging apps automatically strip EXIF metadata on upload.",
                evidence_refs=[evidence_id],
            )
        )

    # Check for trailing bytes appended after image EOF marker (steganography / appended payload indicator)
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        iend_idx = data.find(b"IEND\xaeB`\x82")
        if iend_idx != -1 and (iend_idx + 8) < len(data):
            trailing = len(data) - (iend_idx + 8)
            out.findings.append(
                AnalyzerFinding(
                    finding_code="IMG_TRAILING_DATA_AFTER_EOF",
                    category="steganography_and_tampering",
                    severity="high",
                    title=f"Appended trailing payload detected after PNG IEND ({trailing} bytes)",
                    description="Extra bytes exist past the official end-of-image marker, a common indicator of appended archives or hidden payloads.",
                    detection_method="PNG IEND boundary byte offset check",
                    confidence=0.96,
                    recommendation="Inspect trailing bytes for embedded archives or hidden strings.",
                    limitations="Rarely caused by buggy transfer tools padding file blocks.",
                    evidence_refs=[evidence_id],
                )
            )

    # Extract any URLs embedded in metadata or QR/text markers
    for url_match in set(URL_PATTERN.findall(printable_strings)):
        clean_url = url_match.rstrip(".,;)")
        out.signals.append(
            ExtractedSignal(
                signal_type="url",
                normalized_value=clean_url,
                source_analyzer=out.analyzer_name,
                confidence=0.88,
                explanation="URL string embedded inside image metadata or binary text chunk.",
            )
        )

    return out