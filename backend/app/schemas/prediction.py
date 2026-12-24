"""Prediction, SHAP explanation, Analytics, MLOps, and Notification schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class PredictionInput(BaseModel):
    """Prediction payload; either link an existing shipment_id or pass shipment features."""

    shipment_id: int | None = None
    order_date: datetime | None = None
    type: str = Field(default="DEBIT", max_length=32)
    shipping_mode: str = Field(default="First Class", max_length=32)
    days_for_shipment_scheduled: int = Field(ge=0, le=30, default=1)

    customer_segment: str = Field(default="Consumer", max_length=64)
    customer_country: str = Field(default="Puerto Rico", max_length=100)
    customer_state: str = Field(default="PR", max_length=64)

    market: str = Field(default="Europe", max_length=64)
    order_region: str = Field(default="Western Europe", max_length=100)
    order_country: str = Field(default="France", max_length=100)
    department_name: str = Field(default="Apparel", max_length=100)
    category_name: str = Field(default="Cleats", max_length=100)

    product_price: float = Field(gt=0, default=100.0)
    order_item_quantity: int = Field(ge=1, le=1000, default=1)
    order_item_discount: float = Field(ge=0.0, default=5.0)
    order_item_discount_rate: float = Field(ge=0.0, le=1.0, default=0.05)
    order_item_profit_ratio: float = Field(ge=-5.0, le=1.0, default=0.2)
    sales: float = Field(gt=0, default=100.0)
    sales_per_customer: float = Field(gt=0, default=95.0)
    benefit_per_order: float = Field(default=19.0)
    latitude: float = Field(ge=-90.0, le=90.0, default=18.23)
    longitude: float = Field(ge=-180.0, le=180.0, default=-66.04)


class BatchPredictionRequest(BaseModel):
    items: list[PredictionInput] = Field(min_length=1, max_length=200)


class ShapContributor(BaseModel):
    feature: str
    value: Any
    shap_value: float
    abs_shap: float
    direction: str


class PredictionExplanationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    prediction_id: int
    base_value: float
    shap_sum: float
    top_contributors: list[ShapContributor]
    all_contributors: list[ShapContributor]
    created_at: datetime


class PredictionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    shipment_id: int | None = None
    model_version_id: int | None = None
    predicted_late: bool
    late_probability: float
    risk_level: str
    estimated_duration_days: float | None = None
    decision_threshold: float
    created_at: datetime
    top_contributors: list[ShapContributor] = Field(default_factory=list)


class PaginatedPredictions(BaseModel):
    items: list[PredictionResponse]
    total: int
    page: int
    page_size: int


class NotificationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None = None
    shipment_id: int | None = None
    prediction_id: int | None = None
    event_type: str
    severity: str
    title: str
    message: str
    is_read: bool
    read_at: datetime | None = None
    extra_data: dict[str, Any] | None = None
    created_at: datetime


class ModelVersionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    model_name: str
    version: str
    algorithm: str
    decision_threshold: float
    status: str
    mlflow_run_id: str | None = None
    metrics: dict[str, Any]
    trained_at: datetime
    created_at: datetime


class PipelineRunResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    pipeline_name: str
    status: str
    trigger_source: str
    mlflow_run_id: str | None = None
    model_version: str | None = None
    metrics: dict[str, Any] | None = None
    error_message: str | None = None
    started_at: datetime
    completed_at: datetime | None = None
