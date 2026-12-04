from contextlib import asynccontextmanager
import logging
from pathlib import Path
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.cors import CORSMiddleware
from starlette.responses import FileResponse, JSONResponse
from starlette.routing import Mount
from starlette.staticfiles import StaticFiles
from app.core.config import settings
from app.core.logging_config import setup_logging
from app.db_migrate import run_migrations
from app.api.v1.health import health_routes
from app.api.v1.auth import auth_routes
from app.api.v1.investigations import investigation_routes
from app.api.v1.threat_lab import threat_lab_routes
from app.api.v1.campaign_radar import campaign_routes
from app.api.v1.analysis import analysis_routes

setup_logging(settings.DEBUG)
logger = logging.getLogger("digital_detective")

FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"


@asynccontextmanager
async def lifespan(app: Starlette):
    logger.info("Starting %s [%s]", settings.APP_NAME, settings.APP_ENV)
    applied = run_migrations()
    if applied:
        logger.info("Applied database migrations: %s", applied)
    logger.info("AI Optional Layer Enabled: %s", settings.AI_ENABLED)
    yield
    logger.info("Shutting down %s", settings.APP_NAME)


routes = [
    Mount(
        settings.API_V1_PREFIX,
        routes=[
            *health_routes,
            *auth_routes,
            *investigation_routes,
            *threat_lab_routes,
            *campaign_routes,
            *analysis_routes,
        ],
    ),
]

if FRONTEND_DIST.exists():
    routes.append(
        Mount("/", app=StaticFiles(directory=str(FRONTEND_DIST), html=True), name="spa")
    )


async def spa_fallback(request, exc):
    if request.url.path.startswith(settings.API_V1_PREFIX):
        return JSONResponse({"detail": "Not Found"}, status_code=404)
    index_file = FRONTEND_DIST / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return JSONResponse({"detail": "Not Found"}, status_code=404)


middleware = [
    Middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
]

app = Starlette(
    debug=settings.DEBUG,
    routes=routes,
    middleware=middleware,
    lifespan=lifespan,
    exception_handlers={404: spa_fallback},
)
