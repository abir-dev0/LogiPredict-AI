"""Initial LogiPredict AI relational schema.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-08 14:45:00
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa

revision = "0001_initial_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=150), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False, server_default="operator"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_id", "users", ["id"])
    op.create_index("ix_users_email", "users", ["email"], unique=True)
    op.create_index("ix_users_role", "users", ["role"])

    op.create_table(
        "model_versions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("model_name", sa.String(length=128), nullable=False),
        sa.Column("version", sa.String(length=32), nullable=False),
        sa.Column("algorithm", sa.String(length=100), nullable=False),
        sa.Column("decision_threshold", sa.Float(), nullable=False, server_default="0.5"),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="promoted"),
        sa.Column("mlflow_run_id", sa.String(length=128), nullable=True),
        sa.Column("metrics", sa.JSON(), nullable=False),
        sa.Column("trained_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_model_versions_id", "model_versions", ["id"])
    op.create_index("ix_model_versions_model_name", "model_versions", ["model_name"])
    op.create_index("ix_model_versions_status", "model_versions", ["status"])

    op.create_table(
        "shipments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("external_order_id", sa.String(length=64), nullable=True),
        sa.Column("order_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column("type", sa.String(length=32), nullable=False),
        sa.Column("shipping_mode", sa.String(length=32), nullable=False),
        sa.Column("days_for_shipment_scheduled", sa.Integer(), nullable=False),
        sa.Column("days_for_shipping_real", sa.Float(), nullable=True),
        sa.Column("delivery_status", sa.String(length=64), nullable=False, server_default="In Transit"),
        sa.Column("late_delivery_risk_actual", sa.Integer(), nullable=True),
        sa.Column("customer_segment", sa.String(length=64), nullable=False),
        sa.Column("customer_country", sa.String(length=100), nullable=False),
        sa.Column("customer_state", sa.String(length=64), nullable=False),
        sa.Column("market", sa.String(length=64), nullable=False),
        sa.Column("order_region", sa.String(length=100), nullable=False),
        sa.Column("order_country", sa.String(length=100), nullable=False),
        sa.Column("order_city", sa.String(length=150), nullable=True),
        sa.Column("department_name", sa.String(length=100), nullable=False),
        sa.Column("category_name", sa.String(length=100), nullable=False),
        sa.Column("product_name", sa.String(length=255), nullable=True),
        sa.Column("product_price", sa.Float(), nullable=False),
        sa.Column("order_item_quantity", sa.Integer(), nullable=False),
        sa.Column("order_item_discount", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("order_item_discount_rate", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("order_item_profit_ratio", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("sales", sa.Float(), nullable=False),
        sa.Column("sales_per_customer", sa.Float(), nullable=False),
        sa.Column("benefit_per_order", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("latitude", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("longitude", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("created_by_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_shipments_id", "shipments", ["id"])
    op.create_index("ix_shipments_external_order_id", "shipments", ["external_order_id"])
    op.create_index("ix_shipments_order_date", "shipments", ["order_date"])
    op.create_index("ix_shipments_shipping_mode", "shipments", ["shipping_mode"])
    op.create_index("ix_shipments_delivery_status", "shipments", ["delivery_status"])
    op.create_index("ix_shipments_market", "shipments", ["market"])
    op.create_index("ix_shipments_order_region", "shipments", ["order_region"])
    op.create_index("ix_shipments_order_country", "shipments", ["order_country"])

    op.create_table(
        "predictions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("shipment_id", sa.Integer(), sa.ForeignKey("shipments.id", ondelete="CASCADE"), nullable=True),
        sa.Column("model_version_id", sa.Integer(), sa.ForeignKey("model_versions.id", ondelete="SET NULL"), nullable=True),
        sa.Column("requested_by_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("predicted_late", sa.Boolean(), nullable=False),
        sa.Column("late_probability", sa.Float(), nullable=False),
        sa.Column("risk_level", sa.String(length=16), nullable=False),
        sa.Column("estimated_duration_days", sa.Float(), nullable=True),
        sa.Column("decision_threshold", sa.Float(), nullable=False),
        sa.Column("input_snapshot", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_predictions_id", "predictions", ["id"])
    op.create_index("ix_predictions_shipment_id", "predictions", ["shipment_id"])
    op.create_index("ix_predictions_model_version_id", "predictions", ["model_version_id"])
    op.create_index("ix_predictions_predicted_late", "predictions", ["predicted_late"])
    op.create_index("ix_predictions_risk_level", "predictions", ["risk_level"])
    op.create_index("ix_predictions_created_at", "predictions", ["created_at"])

    op.create_table(
        "prediction_explanations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("prediction_id", sa.Integer(), sa.ForeignKey("predictions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("base_value", sa.Float(), nullable=False),
        sa.Column("shap_sum", sa.Float(), nullable=False),
        sa.Column("top_contributors", sa.JSON(), nullable=False),
        sa.Column("all_contributors", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_prediction_explanations_id", "prediction_explanations", ["id"])
    op.create_index(
        "ix_prediction_explanations_prediction_id",
        "prediction_explanations",
        ["prediction_id"],
        unique=True,
    )

    op.create_table(
        "notifications",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("shipment_id", sa.Integer(), sa.ForeignKey("shipments.id", ondelete="SET NULL"), nullable=True),
        sa.Column("prediction_id", sa.Integer(), sa.ForeignKey("predictions.id", ondelete="SET NULL"), nullable=True),
        sa.Column("event_type", sa.String(length=64), nullable=False),
        sa.Column("severity", sa.String(length=16), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("is_read", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("extra_data", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_notifications_id", "notifications", ["id"])
    op.create_index("ix_notifications_user_id", "notifications", ["user_id"])
    op.create_index("ix_notifications_shipment_id", "notifications", ["shipment_id"])
    op.create_index("ix_notifications_event_type", "notifications", ["event_type"])
    op.create_index("ix_notifications_severity", "notifications", ["severity"])
    op.create_index("ix_notifications_is_read", "notifications", ["is_read"])
    op.create_index("ix_notifications_created_at", "notifications", ["created_at"])

    op.create_table(
        "pipeline_runs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("pipeline_name", sa.String(length=128), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False),
        sa.Column("trigger_source", sa.String(length=64), nullable=False, server_default="prefect"),
        sa.Column("mlflow_run_id", sa.String(length=128), nullable=True),
        sa.Column("model_version", sa.String(length=32), nullable=True),
        sa.Column("metrics", sa.JSON(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_pipeline_runs_id", "pipeline_runs", ["id"])
    op.create_index("ix_pipeline_runs_pipeline_name", "pipeline_runs", ["pipeline_name"])
    op.create_index("ix_pipeline_runs_status", "pipeline_runs", ["status"])


def downgrade() -> None:
    op.drop_table("pipeline_runs")
    op.drop_table("notifications")
    op.drop_table("prediction_explanations")
    op.drop_table("predictions")
    op.drop_table("shipments")
    op.drop_table("model_versions")
    op.drop_table("users")
