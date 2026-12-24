"""LogiPredict AI FastAPI application entrypoint."""

from __future__ import annotations

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from backend.app.core.config import PROJECT_ROOT, settings
from backend.app.routers import analytics, auth, mlops, notifications, predictions, shipments


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        description=(
            "Intelligent Logistics & Transportation Management Platform with real-time "
            "late-delivery ML prediction, SHAP explainability, and MLOps monitoring."
        ),
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_origin_regex=(
            r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$"
            r"|^https://[a-zA-Z0-9.-]+\.(on\.expo\.app|exp\.direct|lhr\.life|loca\.lt)$"
        ),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={"detail": "Validation error", "errors": exc.errors()},
        )

    @app.exception_handler(FileNotFoundError)
    async def missing_artifact_handler(_: Request, exc: FileNotFoundError):
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"detail": str(exc)},
        )

    @app.get("/health", tags=["Health"])
    def health_check() -> dict[str, str]:
        return {"status": "ok", "service": settings.app_name, "environment": settings.app_env}

    app.include_router(auth.router)
    app.include_router(shipments.router)
    app.include_router(predictions.router)
    app.include_router(analytics.router)
    app.include_router(mlops.router)
    app.include_router(notifications.router)

    reports_dir = PROJECT_ROOT / "ml" / "reports"
    if reports_dir.exists():
        app.mount("/reports-static", StaticFiles(directory=str(reports_dir)), name="reports-static")

    return app


app = create_app()
