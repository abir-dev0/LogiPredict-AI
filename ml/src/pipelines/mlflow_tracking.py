"""MLflow experiment tracking, model registry, and monitoring helpers."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import mlflow
import mlflow.sklearn
from mlflow.tracking import MlflowClient

from ml.src.config import PROJECT_ROOT, load_params

EXPERIMENT_NAME = "logipredict-late-delivery"
CLASSIFIER_MODEL_NAME = "logipredict-late-delivery-classifier"
REGRESSOR_MODEL_NAME = "logipredict-duration-regressor"


def get_tracking_uri() -> str:
    """Return configured MLflow tracking URI (defaults to local SQLite store)."""
    env_uri = os.getenv("MLFLOW_TRACKING_URI")
    if env_uri:
        return env_uri
    db_path = (PROJECT_ROOT / "mlflow.db").resolve()
    return f"sqlite:///{db_path.as_posix()}"


def configure_mlflow() -> MlflowClient:
    """Configure MLflow tracking URI and ensure the project experiment exists."""
    uri = get_tracking_uri()
    mlflow.set_tracking_uri(uri)
    mlflow.set_experiment(EXPERIMENT_NAME)
    return MlflowClient(tracking_uri=uri)


def evaluate_promotion_criteria(
    metrics: dict[str, Any],
    min_roc_auc: float | None = None,
    min_f1: float | None = None,
) -> dict[str, Any]:
    """Check whether candidate classifier metrics satisfy promotion gates."""
    params = load_params()
    clf_cfg = params["training"]["classification"]
    req_roc_auc = float(min_roc_auc if min_roc_auc is not None else clf_cfg["min_roc_auc"])
    req_f1 = float(min_f1 if min_f1 is not None else clf_cfg["min_f1"])

    roc_auc = float(metrics.get("roc_auc", 0.0))
    f1 = float(metrics.get("f1_score", 0.0))
    passed = (roc_auc >= req_roc_auc) and (f1 >= req_f1)

    return {
        "passed": passed,
        "criteria": {"min_roc_auc": req_roc_auc, "min_f1": req_f1},
        "observed": {"roc_auc": roc_auc, "f1_score": f1},
        "reason": (
            "Candidate meets all promotion thresholds."
            if passed
            else f"Failed gate: roc_auc={roc_auc:.4f} (min {req_roc_auc}), f1={f1:.4f} (min {req_f1})."
        ),
    }


def log_training_run_to_mlflow(
    training_summary: dict[str, Any],
    shap_summary: dict[str, Any] | None = None,
    promote: bool = True,
) -> dict[str, Any]:
    """Log parameters, metrics, artifacts, and register models in MLflow."""
    client = configure_mlflow()
    params = load_params()
    reports_dir = PROJECT_ROOT / "ml" / "reports"
    models_dir = PROJECT_ROOT / "ml" / "models"

    best_clf_name = training_summary["classification"]["best_model"]
    best_clf_metrics = training_summary["classification"]["models"][best_clf_name]["test"]
    best_reg_name = training_summary["regression"]["best_model"]
    best_reg_metrics = training_summary["regression"]["models"][best_reg_name]["test"]

    gate = evaluate_promotion_criteria(best_clf_metrics)
    should_promote = promote and gate["passed"]

    clf_artifact = joblib.load(models_dir / "late_delivery_classifier.joblib")
    reg_artifact = joblib.load(models_dir / "delivery_duration_regressor.joblib")

    with mlflow.start_run(run_name=f"train-{best_clf_name}") as run:
        run_id = run.info.run_id
        mlflow.log_params(
            {
                "best_classifier": best_clf_name,
                "decision_threshold": round(float(training_summary["classification"]["decision_threshold"]), 6),
                "best_regressor": best_reg_name,
                "train_rows": training_summary["splits"]["train_rows"],
                "val_rows": training_summary["splits"]["val_rows"],
                "test_rows": training_summary["splits"]["test_rows"],
                "random_state": params["training"]["random_state"],
                "split_strategy": params["data"]["split_strategy"],
            }
        )

        # Log best classifier test metrics
        for metric_key in ("accuracy", "precision", "recall", "f1_score", "roc_auc", "pr_auc"):
            mlflow.log_metric(f"test_{metric_key}", float(best_clf_metrics[metric_key]))

        # Log regression metrics
        for metric_key in ("mae", "rmse", "r2"):
            mlflow.log_metric(f"test_duration_{metric_key}", float(best_reg_metrics[metric_key]))

        # Log all candidate classifier ROC-AUCs for comparison
        for model_name, model_data in training_summary["classification"]["models"].items():
            mlflow.log_metric(f"{model_name}_test_roc_auc", float(model_data["test"]["roc_auc"]))
            mlflow.log_metric(f"{model_name}_test_f1", float(model_data["test"]["f1_score"]))

        mlflow.set_tags(
            {
                "promotion_gate_passed": str(gate["passed"]),
                "promoted": str(should_promote),
                "dataset": "DataCoSupplyChainDataset",
            }
        )

        # Log diagnostic & SHAP artifacts
        for artifact_name in (
            "model_comparison.json",
            "classification_roc_pr_curves.png",
            "best_model_confusion_matrix.png",
            "shap_global_summary.json",
            "shap_global_importance.png",
            "shap_beeswarm.png",
        ):
            artifact_file = reports_dir / artifact_name
            if artifact_file.exists():
                mlflow.log_artifact(str(artifact_file), artifact_path="reports")

        mlflow.log_artifact(str(models_dir / "late_delivery_classifier.joblib"), artifact_path="joblib_models")
        mlflow.log_artifact(str(models_dir / "delivery_duration_regressor.joblib"), artifact_path="joblib_models")

        clf_info = mlflow.sklearn.log_model(
            sk_model=clf_artifact["pipeline"],
            name="late_delivery_classifier",
            registered_model_name=CLASSIFIER_MODEL_NAME if should_promote else None,
            serialization_format=mlflow.sklearn.SERIALIZATION_FORMAT_CLOUDPICKLE,
        )
        reg_info = mlflow.sklearn.log_model(
            sk_model=reg_artifact["pipeline"],
            name="delivery_duration_regressor",
            registered_model_name=REGRESSOR_MODEL_NAME if should_promote else None,
            serialization_format=mlflow.sklearn.SERIALIZATION_FORMAT_CLOUDPICKLE,
        )

    registered_version = None
    if should_promote:
        versions = client.search_model_versions(f"name='{CLASSIFIER_MODEL_NAME}'")
        matching = [v for v in versions if v.run_id == run_id]
        if matching:
            registered_version = str(matching[0].version)
            client.set_registered_model_alias(
                name=CLASSIFIER_MODEL_NAME,
                alias="champion",
                version=registered_version,
            )

    registry_status = {
        "updated_at": datetime.now(timezone.utc).isoformat(),
        "tracking_uri": get_tracking_uri(),
        "experiment_name": EXPERIMENT_NAME,
        "mlflow_run_id": run_id,
        "registered_model_name": CLASSIFIER_MODEL_NAME,
        "current_model_version": registered_version or "unregistered",
        "model_algorithm": best_clf_name,
        "decision_threshold": float(training_summary["classification"]["decision_threshold"]),
        "status": "promoted" if should_promote else "rejected",
        "promotion_gate": gate,
        "evaluation_metrics": best_clf_metrics,
        "regression_metrics": best_reg_metrics,
        "shap_top_features": (shap_summary or {}).get("top_business_features", [])[:10],
        "artifact_uris": {
            "classifier_model": getattr(clf_info, "model_uri", None),
            "regressor_model": getattr(reg_info, "model_uri", None),
        },
    }
    with (reports_dir / "model_registry_status.json").open("w", encoding="utf-8") as fh:
        json.dump(registry_status, fh, indent=2)

    return registry_status


def get_model_monitoring_summary() -> dict[str, Any]:
    """Return current model version, metrics, experiment history, and status for API/UI."""
    reports_dir = PROJECT_ROOT / "ml" / "reports"
    status_path = reports_dir / "model_registry_status.json"
    registry_status: dict[str, Any] = {}
    if status_path.exists():
        registry_status = json.loads(status_path.read_text(encoding="utf-8"))

    experiments_history: list[dict[str, Any]] = []
    try:
        client = configure_mlflow()
        exp = client.get_experiment_by_name(EXPERIMENT_NAME)
        if exp is not None:
            runs = client.search_runs(
                experiment_ids=[exp.experiment_id],
                order_by=["start_time DESC"],
                max_results=20,
            )
            for r in runs:
                experiments_history.append(
                    {
                        "run_id": r.info.run_id,
                        "status": r.info.status,
                        "start_time": datetime.fromtimestamp(
                            r.info.start_time / 1000.0, tz=timezone.utc
                        ).isoformat(),
                        "params": dict(r.data.params),
                        "metrics": dict(r.data.metrics),
                        "tags": {k: v for k, v in r.data.tags.items() if not k.startswith("mlflow.")},
                    }
                )
    except Exception as exc:  # pragma: no cover - defensive fallback
        registry_status["mlflow_warning"] = str(exc)

    return {
        "current_model": registry_status,
        "experiment_history": experiments_history,
    }
