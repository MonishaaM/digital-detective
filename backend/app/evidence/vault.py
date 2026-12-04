import hashlib
from pathlib import Path
import re
from typing import Tuple
import uuid
from starlette.exceptions import HTTPException
from app.core.config import settings

ALLOWED_SIGNATURES: dict[str, tuple[str, str]] = {
    "png": ("image/png", ".png"),
    "jpeg": ("image/jpeg", ".jpg"),
    "webp": ("image/webp", ".webp"),
    "gif": ("image/gif", ".gif"),
    "pdf": ("application/pdf", ".pdf"),
}

SAFE_FILENAME_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_display_filename(raw_name: str | None) -> str:
    if not raw_name:
        return "unnamed_evidence"
    base = Path(raw_name).name.strip()
    cleaned = SAFE_FILENAME_RE.sub("_", base).strip("._")
    return (cleaned or "unnamed_evidence")[:200]


def detect_verified_mime(data: bytes) -> Tuple[str, str]:
    if len(data) < 8:
        raise HTTPException(status_code=400, detail="Uploaded file is empty or truncated.")

    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ALLOWED_SIGNATURES["png"]
    if data.startswith(b"\xff\xd8\xff"):
        return ALLOWED_SIGNATURES["jpeg"]
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ALLOWED_SIGNATURES["webp"]
    if data.startswith((b"GIF87a", b"GIF89a")):
        return ALLOWED_SIGNATURES["gif"]
    if data.lstrip()[:5] == b"%PDF-":
        return ALLOWED_SIGNATURES["pdf"]

    raise HTTPException(
        status_code=415,
        detail="Unsupported or mismatched file signature. Allowed formats: PNG, JPEG, WebP, GIF, PDF.",
    )


def compute_sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def store_evidence_bytes(data: bytes, original_filename: str | None) -> dict:
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    mime_type, safe_ext = detect_verified_mime(data)
    display_name = sanitize_display_filename(original_filename)
    sha256_hex = compute_sha256(data)

    storage_root = Path(settings.EVIDENCE_STORAGE_DIR).resolve()
    storage_root.mkdir(parents=True, exist_ok=True)

    stored_filename = f"{uuid.uuid4().hex}{safe_ext}"
    target_path = (storage_root / stored_filename).resolve()

    if not target_path.is_relative_to(storage_root):
        raise HTTPException(status_code=400, detail="Invalid storage path resolution.")

    target_path.write_bytes(data)

    return {
        "original_filename": display_name,
        "stored_rel_path": stored_filename,
        "mime_type": mime_type,
        "byte_size": len(data),
        "sha256_hex": sha256_hex,
    }


def resolve_safe_evidence_path(stored_rel_path: str) -> Path:
    storage_root = Path(settings.EVIDENCE_STORAGE_DIR).resolve()
    candidate = (storage_root / Path(stored_rel_path).name).resolve()
    if not candidate.is_relative_to(storage_root) or not candidate.is_file():
        raise HTTPException(status_code=404, detail="Stored evidence file not found on disk.")
    return candidate


def verify_stored_file_integrity(stored_rel_path: str, expected_sha256: str) -> tuple[bool, str]:
    path = resolve_safe_evidence_path(stored_rel_path)
    actual_sha256 = compute_sha256(path.read_bytes())
    return (actual_sha256 == expected_sha256), actual_sha256