"""Shipment ORM model aligned with DataCo prediction-time and historical fields."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db.base import Base, TimestampMixin, utcnow


class Shipment(Base, TimestampMixin):
    __tablename__ = "shipments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    external_order_id: Mapped[str | None] = mapped_column(String(64), index=True, nullable=True)
    order_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True, nullable=False)

    type: Mapped[str] = mapped_column(String(32), nullable=False)
    shipping_mode: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    days_for_shipment_scheduled: Mapped[int] = mapped_column(Integer, nullable=False)
    days_for_shipping_real: Mapped[float | None] = mapped_column(Float, nullable=True)
    delivery_status: Mapped[str] = mapped_column(String(64), default="In Transit", index=True, nullable=False)
    late_delivery_risk_actual: Mapped[int | None] = mapped_column(Integer, nullable=True)

    customer_segment: Mapped[str] = mapped_column(String(64), nullable=False)
    customer_country: Mapped[str] = mapped_column(String(100), nullable=False)
    customer_state: Mapped[str] = mapped_column(String(64), nullable=False)

    market: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    order_region: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    order_country: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    order_city: Mapped[str | None] = mapped_column(String(150), nullable=True)

    department_name: Mapped[str] = mapped_column(String(100), nullable=False)
    category_name: Mapped[str] = mapped_column(String(100), nullable=False)
    product_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    product_price: Mapped[float] = mapped_column(Float, nullable=False)
    order_item_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    order_item_discount: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    order_item_discount_rate: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    order_item_profit_ratio: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    sales: Mapped[float] = mapped_column(Float, nullable=False)
    sales_per_customer: Mapped[float] = mapped_column(Float, nullable=False)
    benefit_per_order: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    latitude: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    created_by_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    created_by = relationship("User", back_populates="shipments")
    predictions = relationship("Prediction", back_populates="shipment", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="shipment")
