"""Database initialization and realistic DataCo seed script."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
from sqlalchemy.orm import Session

from backend.app.core.config import PROJECT_ROOT
from backend.app.core.security import hash_password
from backend.app.db.base import Base
from backend.app.db.session import SessionLocal, engine
from backend.app.models import (
    ModelVersion,
    PipelineRun,
    Prediction,
    PredictionExplanation,
    Shipment,
    User,
)
from backend.app.services.ml_service import ml_service
from backend.app.services.notification_service import create_notification


def _seed_users(db: Session) -> User:
    seed_accounts = [
        (
            os.getenv("SEED_ADMIN_EMAIL", "admin@logipredict.ai"),
            "Platform Administrator",
            os.getenv("SEED_ADMIN_PASSWORD", "AdminLogi2026!"),
            "admin",
        ),
        (
            os.getenv("SEED_OPERATOR_EMAIL", "operator@logipredict.ai"),
            "Logistics Operator",
            os.getenv("SEED_OPERATOR_PASSWORD", "OperatorLogi2026!"),
            "operator",
        ),
        (
            os.getenv("SEED_ANALYST_EMAIL", "analyst@logipredict.ai"),
            "Supply Chain Analyst",
            os.getenv("SEED_ANALYST_PASSWORD", "AnalystLogi2026!"),
            "analyst",
        ),
    ]
    admin_user: User | None = None
    for email, full_name, pwd, role in seed_accounts:
        user = db.query(User).filter(User.email == email.lower()).first()
        if user is None:
            user = User(
                email=email.lower(),
                full_name=full_name,
                hashed_password=hash_password(pwd),
                role=role,
                is_active=True,
            )
            db.add(user)
            db.flush()
        if role == "admin":
            admin_user = user
    assert admin_user is not None
    return admin_user


def _seed_mlops_metadata(db: Session) -> ModelVersion | None:
    reports_dir = PROJECT_ROOT / "ml" / "reports"
    reg_path = reports_dir / "model_registry_status.json"
    pipe_path = reports_dir / "latest_pipeline_run.json"

    mv = db.query(ModelVersion).first()
    if mv is None and reg_path.exists():
        reg = json.loads(reg_path.read_text(encoding="utf-8"))
        mv = ModelVersion(
            model_name=reg.get("registered_model_name", "logipredict-late-delivery-classifier"),
            version=str(reg.get("current_model_version", "1")),
            algorithm=reg.get("model_algorithm", "gradient_boosting"),
            decision_threshold=float(reg.get("decision_threshold", 0.5)),
            status=reg.get("status", "promoted"),
            mlflow_run_id=reg.get("mlflow_run_id"),
            metrics=reg.get("evaluation_metrics", {}),
            trained_at=datetime.fromisoformat(reg["updated_at"]),
        )
        db.add(mv)
        db.flush()

    if db.query(PipelineRun).count() == 0 and pipe_path.exists():
        pr_data = json.loads(pipe_path.read_text(encoding="utf-8"))
        completed_at = datetime.fromisoformat(pr_data["completed_at"])
        db.add(
            PipelineRun(
                pipeline_name=pr_data.get("pipeline_name", "logipredict-mlops-training-pipeline"),
                status=pr_data.get("status", "success"),
                trigger_source="prefect",
                mlflow_run_id=pr_data.get("mlflow_run_id"),
                model_version=str(pr_data.get("model_version", "1")),
                metrics=pr_data.get("promotion_gate", {}).get("observed", {}),
                started_at=completed_at,
                completed_at=completed_at,
            )
        )
    return mv


def _seed_shipments_and_predictions(
    db: Session,
    admin_user: User,
    active_model: ModelVersion | None,
    n_shipments: int = 250,
    n_predictions: int = 25,
) -> dict[str, int]:
    if db.query(Shipment).count() > 0:
        return {"shipments_seeded": 0, "predictions_seeded": 0}

    test_parquet = PROJECT_ROOT / "data" / "processed" / "test.parquet"
    raw_csv = PROJECT_ROOT / "archive" / "DataCoSupplyChainDataset.csv"
    if test_parquet.exists():
        df = pd.read_parquet(test_parquet).head(n_shipments)
    elif raw_csv.exists():
        df = pd.read_csv(raw_csv, encoding="latin1").tail(n_shipments)
    else:
        return {"shipments_seeded": 0, "predictions_seeded": 0}

    created_shipments: list[Shipment] = []
    for _, row in df.iterrows():
        order_dt = pd.to_datetime(row.get("order date (DateOrders)"), errors="coerce")
        if pd.isna(order_dt):
            order_dt_py = datetime.now(timezone.utc)
        else:
            order_dt_py = order_dt.to_pydatetime().replace(tzinfo=timezone.utc)

        shipment = Shipment(
            external_order_id=str(row.get("Order Id", "")),
            order_date=order_dt_py,
            type=str(row.get("Type", "DEBIT")),
            shipping_mode=str(row.get("Shipping Mode", "Standard Class")),
            days_for_shipment_scheduled=int(row.get("Days for shipment (scheduled)", 4)),
            days_for_shipping_real=(
                float(row["Days for shipping (real)"])
                if pd.notna(row.get("Days for shipping (real)"))
                else None
            ),
            delivery_status=str(row.get("Delivery Status", "In Transit")),
            late_delivery_risk_actual=(
                int(row["Late_delivery_risk"]) if pd.notna(row.get("Late_delivery_risk")) else None
            ),
            customer_segment=str(row.get("Customer Segment", "Consumer")),
            customer_country=str(row.get("Customer Country", "Puerto Rico")),
            customer_state=str(row.get("Customer State", "PR")),
            market=str(row.get("Market", "USCA")),
            order_region=str(row.get("Order Region", "West of USA")),
            order_country=str(row.get("Order Country", "Estados Unidos")),
            order_city=str(row.get("Order City", "")) or None,
            department_name=str(row.get("Department Name", "Fan Shop")),
            category_name=str(row.get("Category Name", "Camping & Hiking")),
            product_name=str(row.get("Product Name", "")) or None,
            product_price=float(row.get("Product Price", 100.0)),
            order_item_quantity=int(row.get("Order Item Quantity", 1)),
            order_item_discount=float(row.get("Order Item Discount", 0.0)),
            order_item_discount_rate=float(row.get("Order Item Discount Rate", 0.0)),
            order_item_profit_ratio=float(row.get("Order Item Profit Ratio", 0.1)),
            sales=float(row.get("Sales", 100.0)),
            sales_per_customer=float(row.get("Sales per customer", 100.0)),
            benefit_per_order=float(row.get("Benefit per order", 10.0)),
            latitude=float(row.get("Latitude", 18.23)),
            longitude=float(row.get("Longitude", -66.04)),
            created_by_id=admin_user.id,
        )
        db.add(shipment)
        created_shipments.append(shipment)

    db.flush()

    # Run real ML + SHAP predictions on initial sample of shipments
    preds_count = 0
    if (PROJECT_ROOT / "ml" / "models" / "late_delivery_classifier.joblib").exists():
        for shp in created_shipments[:n_predictions]:
            res = ml_service.predict_and_explain(shp)
            pred = Prediction(
                shipment_id=shp.id,
                model_version_id=active_model.id if active_model else None,
                requested_by_id=admin_user.id,
                predicted_late=res["predicted_late"],
                late_probability=res["late_probability"],
                risk_level=res["risk_level"],
                estimated_duration_days=res["estimated_duration_days"],
                decision_threshold=res["decision_threshold"],
                input_snapshot=res["input_snapshot"],
            )
            db.add(pred)
            db.flush()
            db.add(
                PredictionExplanation(
                    prediction_id=pred.id,
                    base_value=res["explanation"]["base_value"],
                    shap_sum=res["explanation"]["shap_sum"],
                    top_contributors=res["explanation"]["top_contributors"],
                    all_contributors=res["explanation"]["all_contributors"],
                )
            )
            if res["risk_level"] == "high":
                create_notification(
                    db,
                    event_type="high_risk_shipment",
                    severity="critical",
                    title=f"High Delay Risk Detected (Shipment #{shp.id})",
                    message=(
                        f"Shipment #{shp.id} ({shp.shipping_mode} to {shp.order_country}) "
                        f"scored {res['late_probability'] * 100:.1f}% delay risk."
                    ),
                    user_id=admin_user.id,
                    shipment_id=shp.id,
                    prediction_id=pred.id,
                    emit_webhook=False,
                )
            preds_count += 1

    return {"shipments_seeded": len(created_shipments), "predictions_seeded": preds_count}


def seed_database() -> dict[str, int]:
    """Ensure tables exist and seed initial users, MLOps metadata, and shipments."""
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        admin_user = _seed_users(db)
        active_model = _seed_mlops_metadata(db)
        counts = _seed_shipments_and_predictions(db, admin_user, active_model)
        db.commit()
        return counts
    finally:
        db.close()


if __name__ == "__main__":
    print(json.dumps(seed_database(), indent=2))
