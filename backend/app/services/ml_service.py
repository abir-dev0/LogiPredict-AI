"""Real ML inference and SHAP explainability service reusing Phase 1 & 2 artifacts."""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from backend.app.core.config import settings
from backend.app.models.shipment import Shipment
from backend.app.schemas.prediction import PredictionInput
from ml.src.data.preprocess import engineer_prediction_time_features
from ml.src.explainability.shap_explainer import ShapDelayExplainer
from ml.src.features.build_features import select_model_inputs


def payload_to_model_record(payload: PredictionInput | Shipment) -> dict[str, Any]:
    """Map API PredictionInput or Shipment ORM model to DataCo prediction-time feature schema."""
    order_dt = getattr(payload, "order_date", None) or datetime.now(timezone.utc)
    if isinstance(order_dt, datetime):
        order_date_str = order_dt.strftime("%Y-%m-%d %H:%M:%S")
    else:
        order_date_str = str(order_dt)

    return {
        "Days for shipment (scheduled)": int(payload.days_for_shipment_scheduled),
        "Benefit per order": float(payload.benefit_per_order),
        "Sales per customer": float(payload.sales_per_customer),
        "Order Item Discount": float(payload.order_item_discount),
        "Order Item Discount Rate": float(payload.order_item_discount_rate),
        "Order Item Profit Ratio": float(payload.order_item_profit_ratio),
        "Order Item Quantity": int(payload.order_item_quantity),
        "Sales": float(payload.sales),
        "Product Price": float(payload.product_price),
        "Latitude": float(payload.latitude),
        "Longitude": float(payload.longitude),
        "order date (DateOrders)": order_date_str,
        "Type": str(payload.type),
        "Shipping Mode": str(payload.shipping_mode),
        "Customer Segment": str(payload.customer_segment),
        "Market": str(payload.market),
        "Order Region": str(payload.order_region),
        "Department Name": str(payload.department_name),
        "Category Name": str(payload.category_name),
        "Order Country": str(payload.order_country),
        "Customer Country": str(payload.customer_country),
        "Customer State": str(payload.customer_state),
    }


class MLInferenceService:
    """Loads joblib classifier, duration regressor, and SHAP explainer for live predictions."""

    def __init__(self) -> None:
        self._clf_artifact: dict[str, Any] | None = None
        self._reg_artifact: dict[str, Any] | None = None
        self._explainer: ShapDelayExplainer | None = None

    def _ensure_loaded(self) -> None:
        clf_path = Path(settings.classifier_model_path)
        reg_path = Path(settings.regressor_model_path)
        if not clf_path.exists():
            raise FileNotFoundError(f"Trained classifier artifact missing at {clf_path}")

        if self._clf_artifact is None:
            self._clf_artifact = joblib.load(clf_path)
        if self._reg_artifact is None and reg_path.exists():
            self._reg_artifact = joblib.load(reg_path)
        if self._explainer is None:
            self._explainer = ShapDelayExplainer(model_path=clf_path)

    def predict_and_explain(
        self,
        payload: PredictionInput | Shipment,
        top_k: int = 8,
    ) -> dict[str, Any]:
        """Run late-delivery classification, duration estimation, and local SHAP explanation."""
        self._ensure_loaded()
        assert self._clf_artifact is not None
        assert self._explainer is not None

        raw_record = payload_to_model_record(payload)
        df = pd.DataFrame([raw_record])
        engineered = engineer_prediction_time_features(df)
        X = select_model_inputs(engineered)

        # Classifier prediction + real SHAP explanation
        shap_result = self._explainer.explain_record(X, top_k=top_k)
        prob = float(shap_result["predicted_probability"])
        threshold = float(self._clf_artifact.get("decision_threshold", 0.5))
        predicted_late = prob >= threshold

        if prob >= settings.high_risk_threshold:
            risk_level = "high"
        elif predicted_late or prob >= 0.45:
            risk_level = "medium"
        else:
            risk_level = "low"

        # Duration regression estimate
        estimated_days: float | None = None
        if self._reg_artifact is not None:
            reg_pipe = self._reg_artifact["pipeline"]
            estimated_days = round(float(reg_pipe.predict(X)[0]), 2)

        return {
            "model_name": self._clf_artifact.get("model_name", "gradient_boosting"),
            "predicted_late": bool(predicted_late),
            "late_probability": round(prob, 4),
            "risk_level": risk_level,
            "estimated_duration_days": estimated_days,
            "decision_threshold": round(threshold, 4),
            "input_snapshot": raw_record,
            "explanation": {
                "base_value": float(shap_result["base_value"]),
                "shap_sum": float(shap_result["shap_sum"]),
                "top_contributors": shap_result["top_contributors"],
                "all_contributors": shap_result["all_contributors"],
            },
        }


ml_service = MLInferenceService()
