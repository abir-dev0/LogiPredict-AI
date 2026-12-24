"""Integration tests for trained Phase 1 model artifacts and metrics reports."""

from __future__ import annotations

import json
from pathlib import Path

import joblib
import pandas as pd
import pytest

from ml.src.config import ALL_MODEL_INPUT_FEATURES, PROJECT_ROOT
from ml.src.data.preprocess import engineer_prediction_time_features
from ml.src.features.build_features import select_model_inputs


CLF_PATH = PROJECT_ROOT / "ml" / "models" / "late_delivery_classifier.joblib"
REG_PATH = PROJECT_ROOT / "ml" / "models" / "delivery_duration_regressor.joblib"
REPORT_PATH = PROJECT_ROOT / "ml" / "reports" / "model_comparison.json"


@pytest.mark.skipif(not CLF_PATH.exists(), reason="Classifier artifact not trained yet")
def test_saved_classifier_inference():
    artifact = joblib.load(CLF_PATH)
    pipeline = artifact["pipeline"]
    assert list(artifact["feature_columns"]) == list(ALL_MODEL_INPUT_FEATURES)

    sample = pd.DataFrame(
        [
            {
                "Days for shipment (scheduled)": 1,
                "Benefit per order": 30.0,
                "Sales per customer": 190.0,
                "Order Item Discount": 10.0,
                "Order Item Discount Rate": 0.05,
                "Order Item Profit Ratio": 0.18,
                "Order Item Quantity": 1,
                "Sales": 200.0,
                "Product Price": 200.0,
                "Latitude": 18.23,
                "Longitude": -66.04,
                "order date (DateOrders)": "2026-12-07 09:00:00",
                "Type": "DEBIT",
                "Shipping Mode": "First Class",
                "Customer Segment": "Corporate",
                "Market": "Europe",
                "Order Region": "Western Europe",
                "Department Name": "Apparel",
                "Category Name": "Cleats",
                "Order Country": "France",
                "Customer Country": "Estados Unidos",
                "Customer State": "CA",
            }
        ]
    )
    X = select_model_inputs(engineer_prediction_time_features(sample))
    probs = pipeline.predict_proba(X)
    assert probs.shape == (1, 2)
    assert 0.0 <= float(probs[0, 1]) <= 1.0


@pytest.mark.skipif(not REG_PATH.exists(), reason="Regressor artifact not trained yet")
def test_saved_regressor_inference():
    artifact = joblib.load(REG_PATH)
    pipeline = artifact["pipeline"]
    sample = pd.DataFrame(
        [
            {
                "Days for shipment (scheduled)": 4,
                "Benefit per order": 30.0,
                "Sales per customer": 190.0,
                "Order Item Discount": 10.0,
                "Order Item Discount Rate": 0.05,
                "Order Item Profit Ratio": 0.18,
                "Order Item Quantity": 1,
                "Sales": 200.0,
                "Product Price": 200.0,
                "Latitude": 18.23,
                "Longitude": -66.04,
                "order date (DateOrders)": "2026-12-07 09:00:00",
                "Type": "TRANSFER",
                "Shipping Mode": "Standard Class",
                "Customer Segment": "Consumer",
                "Market": "LATAM",
                "Order Region": "South America",
                "Department Name": "Fan Shop",
                "Category Name": "Camping & Hiking",
                "Order Country": "Brazil",
                "Customer Country": "Puerto Rico",
                "Customer State": "PR",
            }
        ]
    )
    X = select_model_inputs(engineer_prediction_time_features(sample))
    pred_days = pipeline.predict(X)
    assert pred_days.shape == (1,)
    assert 0.0 <= float(pred_days[0]) <= 10.0


@pytest.mark.skipif(not REPORT_PATH.exists(), reason="Model comparison report not generated yet")
def test_model_comparison_report_schema():
    report = json.loads(REPORT_PATH.read_text(encoding="utf-8"))
    assert "classification" in report
    assert "regression" in report
    for name in ("logistic_regression", "random_forest", "gradient_boosting"):
        metrics = report["classification"]["models"][name]["test"]
        assert 0.0 <= metrics["roc_auc"] <= 1.0
        assert 0.0 <= metrics["f1_score"] <= 1.0
