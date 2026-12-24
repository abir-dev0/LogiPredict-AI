"""Shipment CRUD schemas."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

ShippingModeType = Literal["Standard Class", "First Class", "Second Class", "Same Day"]
TransactionType = Literal["DEBIT", "TRANSFER", "CASH", "PAYMENT"]


class ShipmentBase(BaseModel):
    external_order_id: str | None = Field(default=None, max_length=64)
    order_date: datetime | None = None
    type: TransactionType = "DEBIT"
    shipping_mode: ShippingModeType = "Standard Class"
    days_for_shipment_scheduled: int = Field(ge=0, le=30, default=4)
    days_for_shipping_real: float | None = Field(default=None, ge=0, le=60)
    delivery_status: str = Field(default="In Transit", max_length=64)
    late_delivery_risk_actual: int | None = Field(default=None, ge=0, le=1)

    customer_segment: str = Field(default="Consumer", max_length=64)
    customer_country: str = Field(default="Estados Unidos", max_length=100)
    customer_state: str = Field(default="CA", max_length=64)

    market: str = Field(default="USCA", max_length=64)
    order_region: str = Field(default="West of USA", max_length=100)
    order_country: str = Field(default="Estados Unidos", max_length=100)
    order_city: str | None = Field(default=None, max_length=150)

    department_name: str = Field(default="Fan Shop", max_length=100)
    category_name: str = Field(default="Camping & Hiking", max_length=100)
    product_name: str | None = Field(default=None, max_length=255)
    product_price: float = Field(gt=0)
    order_item_quantity: int = Field(ge=1, le=1000, default=1)
    order_item_discount: float = Field(ge=0.0, default=0.0)
    order_item_discount_rate: float = Field(ge=0.0, le=1.0, default=0.0)
    order_item_profit_ratio: float = Field(ge=-5.0, le=1.0, default=0.15)
    sales: float = Field(gt=0)
    sales_per_customer: float = Field(gt=0)
    benefit_per_order: float = Field(default=0.0)
    latitude: float = Field(ge=-90.0, le=90.0, default=34.05)
    longitude: float = Field(ge=-180.0, le=180.0, default=-118.24)


class ShipmentCreate(ShipmentBase):
    pass


class ShipmentUpdate(BaseModel):
    shipping_mode: ShippingModeType | None = None
    days_for_shipment_scheduled: int | None = Field(default=None, ge=0, le=30)
    days_for_shipping_real: float | None = Field(default=None, ge=0, le=60)
    delivery_status: str | None = Field(default=None, max_length=64)
    late_delivery_risk_actual: int | None = Field(default=None, ge=0, le=1)
    market: str | None = Field(default=None, max_length=64)
    order_region: str | None = Field(default=None, max_length=100)
    order_country: str | None = Field(default=None, max_length=100)
    order_city: str | None = Field(default=None, max_length=150)


class ShipmentResponse(ShipmentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    order_date: datetime
    created_by_id: int | None = None
    created_at: datetime
    updated_at: datetime


class PaginatedShipments(BaseModel):
    items: list[ShipmentResponse]
    total: int
    page: int
    page_size: int
    pages: int
