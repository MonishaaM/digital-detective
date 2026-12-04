from datetime import datetime, timezone
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route
from app.core.config import settings
from app.core.database import check_database_health


async def system_health(request: Request) -> JSONResponse:
    db_ok, db_detail = check_database_health()
    return JSONResponse(
        {
            "status": "operational" if db_ok else "degraded",
            "service": settings.APP_NAME,
            "environment": settings.APP_ENV,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "database": {
                "connected": db_ok,
                "engine": "MySQL 8.x (PyMySQL Pure-Python)",
                "detail": db_detail,
            },
            "ai_subsystem": {
                "enabled": settings.AI_ENABLED,
                "provider": settings.AI_PROVIDER if settings.AI_ENABLED else "disabled_by_default",
                "mode": "deterministic_only" if not settings.AI_ENABLED else "hybrid_assisted",
            },
        }
    )


health_routes = [
    Route("/health", endpoint=system_health, methods=["GET"]),
]