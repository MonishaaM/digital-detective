from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse, Response
from starlette.routing import Route
from app.api.v1.auth import require_current_user
from app.engine.pipeline import run_investigation_pipeline
from app.reports.generator import export_investigation_report, fetch_full_case_dossier
from app.repositories.investigation_repository import get_user_investigation
from app.repositories.user_repository import log_audit_event


async def run_analysis_endpoint(request: Request) -> JSONResponse:
    user = require_current_user(request)
    inv_id = request.path_params["investigation_id"]
    inv = get_user_investigation(investigation_id=inv_id, user_id=user["id"])
    if not inv:
        raise HTTPException(status_code=404, detail="Investigation not found.")

    perform_dns = request.query_params.get("live_dns", "true").lower() not in ("0", "false", "no")

    try:
        summary = run_investigation_pipeline(
            investigation_id=inv_id,
            user_id=user["id"],
            perform_live_dns=perform_dns,
        )
    except ValueError as exc:
        return JSONResponse({"detail": str(exc)}, status_code=422)

    log_audit_event(
        action="investigation.analyzed",
        resource_type="investigation",
        user_id=user["id"],
        investigation_id=inv_id,
        resource_id=inv_id,
        ip_address=request.client.host if request.client else None,
        details={
            "numeric_score": summary["risk_assessment"]["numeric_score"],
            "risk_level": summary["risk_assessment"]["risk_level"],
        },
    )
    return JSONResponse(summary)


async def get_results_endpoint(request: Request) -> JSONResponse:
    user = require_current_user(request)
    inv_id = request.path_params["investigation_id"]
    dossier = fetch_full_case_dossier(investigation_id=inv_id, user_id=user["id"])
    if not dossier:
        raise HTTPException(status_code=404, detail="Investigation not found.")
    return JSONResponse(dossier)


async def export_report_endpoint(request: Request) -> Response:
    user = require_current_user(request)
    inv_id = request.path_params["investigation_id"]
    fmt = request.query_params.get("format", "markdown").lower()
    if fmt not in {"markdown", "json"}:
        return JSONResponse({"detail": "Format must be 'markdown' or 'json'."}, status_code=422)

    try:
        report = export_investigation_report(investigation_id=inv_id, user_id=user["id"], fmt=fmt)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Investigation not found.") from exc

    log_audit_event(
        action="report.exported",
        resource_type="report",
        user_id=user["id"],
        investigation_id=inv_id,
        resource_id=report["report_id"],
        ip_address=request.client.host if request.client else None,
        details={"format": fmt, "sha256": report["sha256_hex"]},
    )

    if request.query_params.get("download", "false").lower() in ("1", "true"):
        media = "application/json" if fmt == "json" else "text/markdown; charset=utf-8"
        return Response(
            content=report["content"],
            media_type=media,
            headers={
                "Content-Disposition": f'attachment; filename="{report["filename"]}"',
                "X-Report-SHA256": report["sha256_hex"],
            },
        )

    return JSONResponse(
        {
            "report_id": report["report_id"],
            "investigation_id": report["investigation_id"],
            "format": report["format"],
            "filename": report["filename"],
            "sha256_hex": report["sha256_hex"],
            "content": report["content"],
        }
    )


analysis_routes = [
    Route("/investigations/{investigation_id:str}/analyze", endpoint=run_analysis_endpoint, methods=["POST"]),
    Route("/investigations/{investigation_id:str}/results", endpoint=get_results_endpoint, methods=["GET"]),
    Route("/investigations/{investigation_id:str}/report", endpoint=export_report_endpoint, methods=["GET"]),
]