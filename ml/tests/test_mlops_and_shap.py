"""Tests for SHAP explainability, MLflow promotion gates, and Prefect MLOps pipeline."""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
import pytest

from ml.src.config import PROJECT_ROOT
from ml.src.explainability.shap_explainer import ShapDelayExplainer
from ml.src.pipelines.mlflow_tracking import evaluate_promotion_criteria, get_model_monitoring_summary

CLF_PATH = PROJECT_ROOT / "ml" / "models" / "late_delivery_classifier.joblib"
TEST_PARQUET = PROJECT_ROOT / "data" / "processed" / "test.parquet"


def test_promotion_gate_pass_and_fail():
    passed = evaluate_promotion_criteria({"roc_auc": 0.77, "f1_score": 0.70}, min_roc_auc=0.70, min_f1=0.65)
    assert passed["passed"] is True

    failed_auc = evaluate_promotion_criteria({"roc_auc": 0.62, "f1_score": 0.70}, min_roc_auc=0.70, min_f1=0.65)
    assert failed_auc["passed"] is False

    failed_f1 = evaluate_promotion_criteria({"roc_auc": 0.77, "f1_score": 0.50}, min_roc_auc=0.70, min_f1=0.65)
    assert failed_f1["passed"] is False


@pytest.mark.skipif(not CLF_PATH.exists(), reason="Classifier artifact not trained yet")
def test_shap_single_record_explanation_and_waterfall(tmp_path: Path):
    explainer = ShapDelayExplainer()
    sample = {
        "Days for shipment (scheduled)": 1,
        "Benefit per order": 25.0,
        "Sales per customer": 180.0,
        "Order Item Discount": 10.0,
        "Order Item Discount Rate": 0.05,
        "Order Item Profit Ratio": 0.14,
        "Order Item Quantity": 2,
        "Sales": 190.0,
        "Product Price": 95.0,
        "Latitude": 18.23,
        "Longitude": -66.04,
        "order date (DateOrders)": "2026-12-07 11:00:00",
        "Type": "DEBIT",
        "Shipping Mode": "First Class",
        "Customer Segment": "Corporate",
        "Market": "Europe",
        "Order Region": "Western Europe",
        "Department Name": "Apparel",
        "Category Name": "Cleats",
        "Order Country": "France",
        "Customer Country": "Puerto Rico",
        "Customer State": "PR",
    }
    waterfall_path = tmp_path / "waterfall.png"
    res = explainer.explain_record(sample, top_k=5, waterfall_path=waterfall_path)

    assert 0.0 <= res["predicted_probability"] <= 1.0
    assert len(res["top_contributors"]) == 5
    assert waterfall_path.exists() and waterfall_path.stat().st_size > 0


@pytest.mark.skipif(
    not (PROJECT_ROOT / "ml" / "reports" / "shap_global_summary.json").exists(),
    reason="Global SHAP report not generated yet",
)
def test_shap_global_artifacts_exist():
    reports_dir = PROJECT_ROOT / "ml" / "reports"
    assert (reports_dir / "shap_global_importance.png").exists()
    assert (reports_dir / "shap_beeswarm.png").exists()
    summary = json.loads((reports_dir / "shap_global_summary.json").read_text(encoding="utf-8"))
    assert len(summary["top_business_features"]) > 0
    assert summary["top_business_features"][0]["mean_abs_shap"] > 0


@pytest.mark.skipif(
    not (PROJECT_ROOT / "ml" / "reports" / "model_registry_status.json").exists(),
    reason="MLflow registry status not generated yet",
)
def test_mlflow_monitoring_summary():
    monitoring = get_model_monitoring_summary()
    assert monitoring["current_model"]["status"] in {"promoted", "rejected"}
    assert len(monitoring["experiment_history"]) >= 1
