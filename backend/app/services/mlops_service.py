"""MLOps monitoring service combining PostgreSQL records with MLflow/SHAP artifacts."""

from __future__ import annotations

import json
from typing import Any

from sqlalchemy.orm import Session

from backend.app.core.config import PROJECT_ROOT
from backend.app.models.ml_ops import ModelVersion, PipelineRun
from ml.src.pipelines.mlflow_tracking import get_model_monitoring_summary


def _read_json_if_exists(path) -> dict[str, Any]:
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    return {}


def get_models_overview(db: Session) -> dict[str, Any]:
    """Return registered model versions from DB plus evaluation & global SHAP summaries."""
    db_models = db.query(ModelVersion).order_by(ModelVersion.trained_at.desc()).all()
    reports_dir = PROJECT_ROOT / "ml" / "reports"
    comparison = _read_json_if_exists(reports_dir / "model_comparison.json")
    shap_global = _read_json_if_exists(reports_dir / "shap_global_summary.json")
    registry_status = _read_json_if_exists(reports_dir / "model_registry_status.json")

    return {
        "models": [
            {
                "id": m.id,
                "model_name": m.model_name,
                "version": m.version,
                "algorithm": m.algorithm,
                "decision_threshold": m.decision_threshold,
                "status": m.status,
                "mlflow_run_id": m.mlflow_run_id,
                "metrics": m.metrics,
                "trained_at": m.trained_at.isoformat(),
            }
            for m in db_models
        ],
        "registry_status": registry_status,
        "model_comparison": comparison,
        "global_shap": shap_global,
    }


def get_experiments_overview() -> dict[str, Any]:
    """Return MLflow experiment runs and active model summary."""
    return get_model_monitoring_summary()


def get_pipelines_overview(db: Session) -> dict[str, Any]:
    """Return Prefect/MLOps pipeline run records from DB and latest report."""
    runs = db.query(PipelineRun).order_by(PipelineRun.started_at.desc()).limit(50).all()
    latest_file = _read_json_if_exists(PROJECT_ROOT / "ml" / "reports" / "latest_pipeline_run.json")
    return {
        "pipeline_runs": [
            {
                "id": r.id,
                "pipeline_name": r.pipeline_name,
                "status": r.status,
                "trigger_source": r.trigger_source,
                "mlflow_run_id": r.mlflow_run_id,
                "model_version": r.model_version,
                "metrics": r.metrics,
                "error_message": r.error_message,
                "started_at": r.started_at.isoformat(),
                "completed_at": r.completed_at.isoformat() if r.completed_at else None,
            }
            for r in runs
        ],
        "latest_prefect_run": latest_file,
    }
