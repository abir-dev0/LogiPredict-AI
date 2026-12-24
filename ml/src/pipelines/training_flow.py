"""Prefect automated MLOps workflow for LogiPredict AI."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from prefect import flow, get_run_logger, task

from ml.src.config import CATEGORICAL_FEATURES, NUMERIC_RAW_FEATURES, PROJECT_ROOT, load_params
from ml.src.data.preprocess import TARGET_CLASSIFICATION, load_raw_dataset, run_preprocessing
from ml.src.explainability.shap_explainer import ShapDelayExplainer
from ml.src.models.train import run_training
from ml.src.pipelines.mlflow_tracking import evaluate_promotion_criteria, log_training_run_to_mlflow


@task(name="1-data-validation", retries=1)
def validate_raw_data_task() -> dict[str, Any]:
    """Validate raw dataset availability, schema, row count, and target integrity."""
    logger = get_run_logger()
    df = load_raw_dataset()
    required = set(NUMERIC_RAW_FEATURES) | set(CATEGORICAL_FEATURES) | {TARGET_CLASSIFICATION, "Order Id"}
    missing_cols = sorted(required - set(df.columns))
    if missing_cols:
        raise ValueError(f"Schema validation failed. Missing columns: {missing_cols}")

    if len(df) < 1000:
        raise ValueError(f"Unexpectedly small dataset: {len(df)} rows")

    target_vals = set(df[TARGET_CLASSIFICATION].dropna().unique().tolist())
    if not target_vals.issubset({0, 1}):
        raise ValueError(f"Unexpected target values in {TARGET_CLASSIFICATION}: {target_vals}")

    report = {
        "validated_at": datetime.now(timezone.utc).isoformat(),
        "row_count": int(len(df)),
        "column_count": int(len(df.columns)),
        "late_delivery_rate": float(df[TARGET_CLASSIFICATION].mean()),
        "status": "passed",
    }
    logger.info("Data validation passed: %s rows, %s columns", report["row_count"], report["column_count"])
    return report


@task(name="2-data-preprocessing")
def preprocess_data_task() -> dict[str, Any]:
    """Clean raw records, engineer prediction-time features, and split chronologically."""
    logger = get_run_logger()
    summary = run_preprocessing()
    logger.info(
        "Preprocessing completed: train=%s, val=%s, test=%s",
        summary["train_rows"],
        summary["val_rows"],
        summary["test_rows"],
    )
    return summary


@task(name="3-model-training")
def train_models_task(skip_if_exists: bool = False) -> dict[str, Any]:
    """Train candidate classifiers and duration regressors, or load cached artifacts if requested."""
    logger = get_run_logger()
    report_path = PROJECT_ROOT / "ml" / "reports" / "model_comparison.json"
    clf_path = PROJECT_ROOT / "ml" / "models" / "late_delivery_classifier.joblib"
    if skip_if_exists and report_path.exists() and clf_path.exists():
        logger.info("Reusing existing trained artifacts from %s", report_path)
        return json.loads(report_path.read_text(encoding="utf-8"))

    summary = run_training()
    logger.info("Training completed. Best classifier: %s", summary["classification"]["best_model"])
    return summary


@task(name="4-model-evaluation-and-shap")
def evaluate_models_task(training_summary: dict[str, Any], shap_sample_size: int = 1500) -> dict[str, Any]:
    """Review test evaluation metrics and generate global SHAP explainability plots."""
    logger = get_run_logger()
    best_name = training_summary["classification"]["best_model"]
    best_metrics = training_summary["classification"]["models"][best_name]["test"]

    explainer = ShapDelayExplainer()
    shap_summary = explainer.generate_global_report(sample_size=shap_sample_size)
    logger.info(
        "Evaluation & SHAP done for %s | ROC-AUC=%.4f F1=%.4f",
        best_name,
        best_metrics["roc_auc"],
        best_metrics["f1_score"],
    )
    return {"best_metrics": best_metrics, "shap_summary": shap_summary}


@task(name="5-experiment-logging")
def log_experiment_task(
    training_summary: dict[str, Any],
    evaluation_output: dict[str, Any],
) -> dict[str, Any]:
    """Log experiment metrics, artifacts, and model versions to MLflow."""
    logger = get_run_logger()
    registry_status = log_training_run_to_mlflow(
        training_summary=training_summary,
        shap_summary=evaluation_output["shap_summary"],
        promote=True,
    )
    logger.info(
        "Logged MLflow run %s (status=%s, version=%s)",
        registry_status["mlflow_run_id"],
        registry_status["status"],
        registry_status["current_model_version"],
    )
    return registry_status


@task(name="6-model-validation-gate")
def validate_and_promote_model_task(
    evaluation_output: dict[str, Any],
    registry_status: dict[str, Any],
) -> dict[str, Any]:
    """Verify promotion criteria and persist pipeline run status."""
    logger = get_run_logger()
    gate = evaluate_promotion_criteria(evaluation_output["best_metrics"])
    pipeline_result = {
        "pipeline_name": "logipredict-mlops-training-pipeline",
        "completed_at": datetime.now(timezone.utc).isoformat(),
        "promotion_gate": gate,
        "mlflow_run_id": registry_status["mlflow_run_id"],
        "model_version": registry_status["current_model_version"],
        "status": "success" if gate["passed"] else "validation_failed",
    }

    reports_dir = PROJECT_ROOT / "ml" / "reports"
    reports_dir.mkdir(parents=True, exist_ok=True)
    with (reports_dir / "latest_pipeline_run.json").open("w", encoding="utf-8") as fh:
        json.dump(pipeline_result, fh, indent=2)

    if not gate["passed"]:
        logger.warning("Model did NOT meet promotion criteria: %s", gate["reason"])
    else:
        logger.info("Model validated and promoted: version %s", registry_status["current_model_version"])

    return pipeline_result


@flow(name="logipredict-mlops-training-pipeline")
def mlops_training_flow(
    reuse_existing_training: bool = False,
    shap_sample_size: int = 1500,
) -> dict[str, Any]:
    """End-to-end automated Prefect pipeline: validate -> preprocess -> train -> evaluate -> log -> promote."""
    # Ensure Prefect runs cleanly locally even without a remote server
    os.environ.setdefault("PREFECT_API_ENABLE_EPHEMERAL_SERVER", "true")

    validation_report = validate_raw_data_task()
    preprocess_summary = preprocess_data_task()
    training_summary = train_models_task(skip_if_exists=reuse_existing_training)
    evaluation_output = evaluate_models_task(training_summary, shap_sample_size=shap_sample_size)
    registry_status = log_experiment_task(training_summary, evaluation_output)
    final_status = validate_and_promote_model_task(evaluation_output, registry_status)

    return {
        "validation": validation_report,
        "preprocessing": preprocess_summary,
        "final_status": final_status,
    }


if __name__ == "__main__":
    # Allow CLI override to reuse Phase 1 training when running initial MLOps registration
    reuse = os.getenv("REUSE_EXISTING_TRAINING", "false").lower() == "true"
    output = mlops_training_flow(reuse_existing_training=reuse)
    print(json.dumps(output, indent=2))
