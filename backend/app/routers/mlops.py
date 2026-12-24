"""MLOps monitoring endpoints for models, MLflow experiments, and Prefect pipelines."""

from __future__ import annotations

from pydantic import BaseModel
from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from backend.app.core.security import get_current_user, require_roles
from backend.app.db.base import utcnow
from backend.app.db.session import get_db
from backend.app.models.ml_ops import PipelineRun
from backend.app.models.user import User
from backend.app.services.mlops_service import (
    get_experiments_overview,
    get_models_overview,
    get_pipelines_overview,
)
from backend.app.services.notification_service import create_notification

router = APIRouter(prefix="/mlops", tags=["MLOps Monitoring"])


class PipelineEventIn(BaseModel):
    pipeline_name: str
    status: str
    trigger_source: str = "prefect"
    mlflow_run_id: str | None = None
    model_version: str | None = None
    metrics: dict | None = None
    error_message: str | None = None


@router.get("/models")
def get_models(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return get_models_overview(db)


@router.get("/experiments")
def get_experiments(
    _: User = Depends(get_current_user),
) -> dict:
    return get_experiments_overview()


@router.get("/pipelines")
def get_pipelines(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    return get_pipelines_overview(db)


@router.post("/pipelines/event", status_code=status.HTTP_201_CREATED)
def record_pipeline_event(
    payload: PipelineEventIn,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin", "operator"])),
) -> dict:
    now = utcnow()
    run = PipelineRun(
        pipeline_name=payload.pipeline_name,
        status=payload.status,
        trigger_source=payload.trigger_source,
        mlflow_run_id=payload.mlflow_run_id,
        model_version=payload.model_version,
        metrics=payload.metrics,
        error_message=payload.error_message,
        started_at=now,
        completed_at=now if payload.status in {"success", "failed", "validation_failed"} else None,
    )
    db.add(run)
    db.flush()

    if payload.status in {"failed", "validation_failed"}:
        event_type = "pipeline_failed" if payload.status == "failed" else "model_performance_warning"
        create_notification(
            db,
            event_type=event_type,
            severity="warning" if payload.status == "validation_failed" else "critical",
            title=f"Pipeline Event: {payload.pipeline_name} ({payload.status})",
            message=payload.error_message or f"Pipeline {payload.pipeline_name} ended with status {payload.status}.",
            extra_data={"pipeline_run_id": run.id, "metrics": payload.metrics or {}},
        )

    db.commit()
    db.refresh(run)
    return {"id": run.id, "status": run.status}
