import json
from typing import Any, Dict
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Route
from app.api.v1.auth import require_current_user
from app.core.rate_limit import enforce_rate_limit
from app.evidence.vault import (
    compute_sha256,
    resolve_safe_evidence_path,
    store_evidence_bytes,
    verify_stored_file_integrity,
)
from app.repositories.investigation_repository import (
    attach_file_evidence,
    attach_url_evidence,
    create_investigation,
    get_user_evidence,
    get_user_investigation,
    list_investigation_audit_events,
    list_investigation_evidence,
    list_user_investigations,
)
from app.repositories.user_repository import log_audit_event

ALLOWED_EVIDENCE_TYPES = {"qr_image", "image", "screenshot", "pdf"}


def _serialize_row(row: Dict[str, Any]) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    for k, v in row.items():
        if hasattr(v, "isoformat"):
            out[k] = v.isoformat()
        elif isinstance(v, str) and k.endswith("_json"):
            try:
                out[k] = json.loads(v)
            except Exception:
                out[k] = v
        else:
            out[k] = v
    return out


async def create_investigation_endpoint(request: Request) -> JSONResponse:
    user = require_current_user(request)
    try:
        body = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid JSON payload.") from exc

    title = str(body.get("title", "")).strip()
    case_type = str(body.get("case_type", "multi_evidence")).strip().lower()
    if len(title) < 3 or len(title) > 200:
        return JSONResponse({"detail": "Investigation title must be 3-200 characters."}, status_code=422)

    inv = create_investigation(user_id=user["id"], title=title, case_type=case_type)
    log_audit_event(
        action="investigation.created",
        resource_type="investigation",
        user_id=user["id"],
        investigation_id=inv["id"],
        resource_id=inv["id"],
        ip_address=request.client.host if request.client else None,
        details={"case_type": inv["case_type"]},
    )
    return JSONResponse(_serialize_row(inv), status_code=201)


async def list_investigations_endpoint(request: Request) -> JSONResponse:
    user = require_current_user(request)
    search = request.query_params.get("q")
    rows = list_user_investigations(user_id=user["id"], search=search)
    return JSONResponse({"items": [_serialize_row(r) for r in rows]})


async def get_investigation_endpoint(request: Request) -> JSONResponse:
    user = require_current_user(request)
    inv_id = request.path_params["investigation_id"]
    inv = get_user_investigation(investigation_id=inv_id, user_id=user["id"])
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    evidence = list_investigation_evidence(investigation_id=inv_id, user_id=user["id"])
    audits = list_investigation_audit_events(investigation_id=inv_id, user_id=user["id"])

    return JSONResponse(
        {
            "investigation": _serialize_row(inv),
            "evidence": [_serialize_row(e) for e in evidence],
            "audit_events": [_serialize_row(a) for a in audits],
        }
    )


async def upload_file_evidence_endpoint(request: Request) -> JSONResponse:
    user = require_current_user(request)
    enforce_rate_limit(request, scope="evidence_upload", max_requests=20, window_seconds=60)

    inv_id = request.path_params["investigation_id"]
    inv = get_user_investigation(investigation_id=inv_id, user_id=user["id"])
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    form = await request.form()
    upload = form.get("file")
    evidence_type = str(form.get("evidence_type", "image")).strip().lower()

    if evidence_type not in ALLOWED_EVIDENCE_TYPES:
        return JSONResponse(
            {"detail": f"Invalid evidence_type. Must be one of {sorted(ALLOWED_EVIDENCE_TYPES)}."},
            status_code=422,
        )

    if upload is None or not hasattr(upload, "read"):
        return JSONResponse({"detail": "Missing multipart 'file' field."}, status_code=422)

    file_bytes = await upload.read()
    stored_info = store_evidence_bytes(data=file_bytes, original_filename=getattr(upload, "filename", None))

    if evidence_type == "pdf" and stored_info["mime_type"] != "application/pdf":
        raise HTTPException(status_code=422, detail="Evidence marked as 'pdf' must have a valid PDF signature.")
    if evidence_type in {"image", "screenshot", "qr_image"} and not stored_info["mime_type"].startswith("image/"):
        raise HTTPException(status_code=422, detail=f"Evidence marked as '{evidence_type}' must be a valid image.")

    record = attach_file_evidence(
        investigation_id=inv_id,
        user_id=user["id"],
        evidence_type=evidence_type,
        stored_info=stored_info,
    )

    log_audit_event(
        action="evidence.uploaded",
        resource_type="evidence",
        user_id=user["id"],
        investigation_id=inv_id,
        resource_id=record["id"],
        ip_address=request.client.host if request.client else None,
        details={
            "sha256": stored_info["sha256_hex"],
            "mime_type": stored_info["mime_type"],
            "byte_size": stored_info["byte_size"],
        },
    )
    return JSONResponse(_serialize_row(record), status_code=201)


async def add_url_evidence_endpoint(request: Request) -> JSONResponse:
    user = require_current_user(request)
    inv_id = request.path_params["investigation_id"]
    inv = get_user_investigation(investigation_id=inv_id, user_id=user["id"])
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    try:
        body = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Invalid JSON payload.") from exc

    raw_url = str(body.get("url", "")).strip()
    if not raw_url or len(raw_url) > 2048:
        return JSONResponse({"detail": "URL must be between 1 and 2048 characters."}, status_code=422)

    sha256_hex = compute_sha256(raw_url.encode("utf-8"))
    record = attach_url_evidence(
        investigation_id=inv_id,
        user_id=user["id"],
        raw_url=raw_url,
        sha256_hex=sha256_hex,
    )
    log_audit_event(
        action="evidence.url_added",
        resource_type="evidence",
        user_id=user["id"],
        investigation_id=inv_id,
        resource_id=record["id"],
        ip_address=request.client.host if request.client else None,
        details={"sha256": sha256_hex},
    )
    return JSONResponse(_serialize_row(record), status_code=201)


async def verify_evidence_integrity_endpoint(request: Request) -> JSONResponse:
    user = require_current_user(request)
    ev_id = request.path_params["evidence_id"]
    ev = get_user_evidence(evidence_id=ev_id, user_id=user["id"])
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence item not found.")

    if ev["evidence_type"] == "url":
        actual_hash = compute_sha256((ev["raw_url"] or "").encode("utf-8"))
        intact = actual_hash == ev["sha256_hex"]
    else:
        intact, actual_hash = verify_stored_file_integrity(ev["stored_rel_path"], ev["sha256_hex"])

    log_audit_event(
        action="evidence.integrity_verified",
        resource_type="evidence",
        user_id=user["id"],
        investigation_id=ev["investigation_id"],
        resource_id=ev_id,
        ip_address=request.client.host if request.client else None,
        details={"intact": intact, "actual_sha256": actual_hash},
    )
    return JSONResponse(
        {
            "evidence_id": ev_id,
            "intact": intact,
            "expected_sha256": ev["sha256_hex"],
            "actual_sha256": actual_hash,
        }
    )


async def download_evidence_endpoint(request: Request) -> FileResponse:
    user = require_current_user(request)
    ev_id = request.path_params["evidence_id"]
    ev = get_user_evidence(evidence_id=ev_id, user_id=user["id"])
    if not ev or not ev.get("stored_rel_path"):
        raise HTTPException(status_code=404, detail="Downloadable evidence file not found.")

    safe_path = resolve_safe_evidence_path(ev["stored_rel_path"])
    log_audit_event(
        action="evidence.downloaded",
        resource_type="evidence",
        user_id=user["id"],
        investigation_id=ev["investigation_id"],
        resource_id=ev_id,
        ip_address=request.client.host if request.client else None,
    )
    return FileResponse(
        path=str(safe_path),
        media_type=ev["mime_type"] or "application/octet-stream",
        filename=ev["original_filename"] or safe_path.name,
    )


async def delete_evidence_endpoint(request: Request) -> JSONResponse:
    from app.core.database import get_db_cursor

    user = require_current_user(request)
    ev_id = request.path_params["evidence_id"]
    ev = get_user_evidence(evidence_id=ev_id, user_id=user["id"])
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence item not found.")

    if ev.get("stored_rel_path"):
        try:
            safe_path = resolve_safe_evidence_path(ev["stored_rel_path"])
            if safe_path.exists():
                safe_path.unlink()
        except HTTPException:
            pass

    with get_db_cursor() as cursor:
        cursor.execute("DELETE FROM evidence_hashes WHERE evidence_id = %s", (ev_id,))
        cursor.execute("DELETE FROM signals WHERE evidence_id = %s", (ev_id,))
        cursor.execute("DELETE FROM evidence_items WHERE id = %s AND user_id = %s", (ev_id, user["id"]))

    log_audit_event(
        action="evidence.deleted",
        resource_type="evidence",
        user_id=user["id"],
        investigation_id=ev["investigation_id"],
        resource_id=ev_id,
    )
    return JSONResponse({"status": "deleted", "evidence_id": ev_id})


async def explain_investigation_endpoint(request: Request) -> JSONResponse:
    import hashlib
    from app.repositories.investigation_repository import get_db_cursor

    user = require_current_user(request)
    inv_id = request.path_params["investigation_id"]

    with get_db_cursor() as cursor:
        cursor.execute(
            "SELECT id, title, case_type, status FROM investigations WHERE id = %s AND user_id = %s LIMIT 1",
            (inv_id, user["id"]),
        )
        inv = cursor.fetchone()
        if not inv:
            raise HTTPException(status_code=404, detail="Investigation not found.")

        cursor.execute(
            "SELECT * FROM risk_assessments WHERE investigation_id = %s LIMIT 1",
            (inv_id,),
        )
        risk = cursor.fetchone() or {}

        cursor.execute(
            "SELECT id, finding_code, category, severity, title, description, recommendation, confidence FROM findings WHERE investigation_id = %s",
            (inv_id,),
        )
        findings = list(cursor.fetchall())

        cursor.execute(
            "SELECT id, relation_type, shared_indicator, explanation FROM correlations WHERE investigation_id = %s",
            (inv_id,),
        )
        correlations = list(cursor.fetchall())

    score = int(risk.get("numeric_score") or 0)
    level = str(risk.get("risk_level") or "low").upper()
    weights = {"critical": 35, "high": 25, "medium": 15, "low": 5, "info": 0}

    lines = [
        f"EXECUTIVE FORENSIC BRIEFING // CASE: {inv['title']} ({inv['case_type'].upper()})",
        f"OVERALL POSTURE: {score}/100 ({level} RISK) | {len(findings)} Findings | {len(correlations)} Cross-Evidence Correlations",
        "",
        "1. SCORE RATIONALE (WHY THIS SCORE WAS ASSIGNED)",
        "   Deterministic severity weights: Critical (+35), High (+25), Medium (+15), Low (+5), Info (+0), plus +8 pts per cross-evidence IOC correlation (capped at 100).",
    ]

    if not findings:
        lines.append("   - No anomalous indicators triggered rule penalties in this case.")
    else:
        for idx, f in enumerate(findings, 1):
            sev = str(f.get("severity") or "info").lower()
            pts = weights.get(sev, 0)
            conf = int(float(f.get("confidence") or 0.85) * 100)
            lines.extend([
                f"   [{idx}] {f['title']} ({sev.upper()} | +{pts} pts | {conf}% confidence)",
                f"       • Why Triggered: {f['description']}",
                f"       • Potential Risk: Category '{f['category']}' exposes users to deceptive redirects, credential harvesting, or unauthorized transactions if interacted with.",
                f"       • Containment: {f.get('recommendation') or 'Quarantine specimen and block associated indicators.'}",
            ])

    if correlations:
        lines.extend(["", "2. CROSS-EVIDENCE CORRELATIONS"])
        for c in correlations:
            lines.append(f"   • {c['shared_indicator']} ({c['relation_type']}): {c['explanation']}")

    explanation_text = "\n".join(lines)
    prompt_digest = hashlib.sha256(f"{inv_id}:{score}:{len(findings)}".encode("utf-8")).hexdigest()

    return JSONResponse({
        "investigation_id": inv_id,
        "provider": "Deterministic Forensic Engine",
        "model_name": "Rule-Matrix v2.4 (Zero-Leak Local)",
        "sanitized_prompt_hash": prompt_digest,
        "explanation_text": explanation_text,
        "numeric_score": score,
        "risk_level": level,
        "summary": f"Calibrated score {score}/100 ({level}) derived from {len(findings)} finding(s) and {len(correlations)} cross-evidence correlation(s).",
    })

investigation_routes = [
    Route("/investigations", endpoint=create_investigation_endpoint, methods=["POST"]),
    Route("/investigations", endpoint=list_investigations_endpoint, methods=["GET"]),
    Route("/investigations/{investigation_id:str}", endpoint=get_investigation_endpoint, methods=["GET"]),
    Route("/investigations/{investigation_id:str}/evidence/upload", endpoint=upload_file_evidence_endpoint, methods=["POST"]),
    Route("/investigations/{investigation_id:str}/evidence/url", endpoint=add_url_evidence_endpoint, methods=["POST"]),
    Route("/evidence/{evidence_id:str}/verify", endpoint=verify_evidence_integrity_endpoint, methods=["GET"]),
    Route("/evidence/{evidence_id:str}/download", endpoint=download_evidence_endpoint, methods=["GET"]),
    Route("/investigations/{investigation_id:str}/explain", endpoint=explain_investigation_endpoint, methods=["POST"]),
    Route("/evidence/{evidence_id:str}", endpoint=delete_evidence_endpoint, methods=["DELETE"]),
]
