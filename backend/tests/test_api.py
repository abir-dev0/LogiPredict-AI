"""End-to-end integration tests for LogiPredict AI FastAPI backend."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.app.core.config import PROJECT_ROOT
from backend.app.core.security import hash_password
from backend.app.db.base import Base
from backend.app.db.session import get_db
from backend.app.main import create_app
from backend.app.models.ml_ops import ModelVersion, PipelineRun
from backend.app.models.user import User


@pytest.fixture()
def client(tmp_path: Path):
    db_file = tmp_path / "test_api.db"
    engine = create_engine(f"sqlite:///{db_file.as_posix()}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    # Seed admin, operator, analyst, and initial model version
    db = TestingSessionLocal()
    db.add_all(
        [
            User(
                email="admin@example.com",
                full_name="Test Admin",
                hashed_password=hash_password("StrongPass123!"),
                role="admin",
                is_active=True,
            ),
            User(
                email="analyst@example.com",
                full_name="Test Analyst",
                hashed_password=hash_password("StrongPass123!"),
                role="analyst",
                is_active=True,
            ),
            ModelVersion(
                model_name="logipredict-late-delivery-classifier",
                version="1",
                algorithm="gradient_boosting",
                decision_threshold=0.5236,
                status="promoted",
                mlflow_run_id="test-run-1",
                metrics={"roc_auc": 0.7742, "f1_score": 0.6998},
            ),
            PipelineRun(
                pipeline_name="logipredict-mlops-training-pipeline",
                status="success",
                trigger_source="prefect",
                mlflow_run_id="test-run-1",
                model_version="1",
                metrics={"roc_auc": 0.7742},
            ),
        ]
    )
    db.commit()
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app = create_app()
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, email: str, password: str) -> str:
    resp = client.post("/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_health_and_openapi(client: TestClient):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    schema = client.get("/openapi.json")
    assert schema.status_code == 200
    assert "/predict/delay" in schema.json()["paths"]


def test_auth_register_login_and_rbac(client: TestClient):
    reg = client.post(
        "/auth/register",
        json={"email": "newop@example.com", "full_name": "New Operator", "password": "Password123!"},
    )
    assert reg.status_code == 201
    op_token = reg.json()["access_token"]

    # Duplicate email returns 409
    dup = client.post(
        "/auth/register",
        json={"email": "newop@example.com", "full_name": "Dup", "password": "Password123!"},
    )
    assert dup.status_code == 409

    # /auth/me works
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {op_token}"})
    assert me.status_code == 200
    assert me.json()["role"] == "operator"

    # Analyst cannot create shipment (403)
    analyst_token = _login(client, "analyst@example.com", "StrongPass123!")
    forbidden = client.post(
        "/shipments",
        headers={"Authorization": f"Bearer {analyst_token}"},
        json={"product_price": 100.0, "sales": 100.0, "sales_per_customer": 95.0},
    )
    assert forbidden.status_code == 403

    # Admin can list users
    admin_token = _login(client, "admin@example.com", "StrongPass123!")
    users_resp = client.get("/users", headers={"Authorization": f"Bearer {admin_token}"})
    assert users_resp.status_code == 200
    assert len(users_resp.json()) >= 3


def test_shipments_crud_and_filtering(client: TestClient):
    admin_token = _login(client, "admin@example.com", "StrongPass123!")
    headers = {"Authorization": f"Bearer {admin_token}"}

    create_resp = client.post(
        "/shipments",
        headers=headers,
        json={
            "external_order_id": "ORD-9001",
            "type": "DEBIT",
            "shipping_mode": "First Class",
            "days_for_shipment_scheduled": 1,
            "market": "Europe",
            "order_region": "Western Europe",
            "order_country": "France",
            "order_city": "Paris",
            "department_name": "Apparel",
            "category_name": "Cleats",
            "product_price": 120.0,
            "order_item_quantity": 2,
            "sales": 240.0,
            "sales_per_customer": 228.0,
            "benefit_per_order": 40.0,
        },
    )
    assert create_resp.status_code == 201, create_resp.text
    shipment_id = create_resp.json()["id"]

    list_resp = client.get("/shipments?search=Paris&shipping_mode=First+Class", headers=headers)
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 1

    upd_resp = client.put(
        f"/shipments/{shipment_id}",
        headers=headers,
        json={"delivery_status": "Late delivery", "days_for_shipping_real": 2.0, "late_delivery_risk_actual": 1},
    )
    assert upd_resp.status_code == 200
    assert upd_resp.json()["delivery_status"] == "Late delivery"

    get_resp = client.get(f"/shipments/{shipment_id}", headers=headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["external_order_id"] == "ORD-9001"

    # Analytics endpoints reflect persisted shipment
    dash = client.get("/analytics/dashboard", headers=headers).json()
    assert dash["total_shipments"] == 1
    assert dash["delayed_shipments"] == 1
    assert client.get("/analytics/delays", headers=headers).status_code == 200
    assert client.get("/analytics/regions", headers=headers).status_code == 200
    assert client.get("/analytics/shipping-modes", headers=headers).status_code == 200

    del_resp = client.delete(f"/shipments/{shipment_id}", headers=headers)
    assert del_resp.status_code == 204


@pytest.mark.skipif(
    not (PROJECT_ROOT / "ml" / "models" / "late_delivery_classifier.joblib").exists(),
    reason="Trained ML artifacts missing",
)
def test_real_ml_predictions_shap_and_notifications(client: TestClient):
    admin_token = _login(client, "admin@example.com", "StrongPass123!")
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Create shipment first
    shp = client.post(
        "/shipments",
        headers=headers,
        json={
            "external_order_id": "ORD-HIGHRISK",
            "type": "DEBIT",
            "shipping_mode": "First Class",
            "days_for_shipment_scheduled": 1,
            "market": "Europe",
            "order_region": "Western Europe",
            "order_country": "France",
            "department_name": "Apparel",
            "category_name": "Cleats",
            "product_price": 150.0,
            "order_item_quantity": 2,
            "sales": 300.0,
            "sales_per_customer": 285.0,
            "benefit_per_order": 45.0,
        },
    ).json()

    pred_resp = client.post(
        "/predict/delay",
        headers=headers,
        json={"shipment_id": shp["id"]},
    )
    assert pred_resp.status_code == 201, pred_resp.text
    pred = pred_resp.json()
    assert 0.0 <= pred["late_probability"] <= 1.0
    assert pred["estimated_duration_days"] is not None
    assert len(pred["top_contributors"]) > 0

    # SHAP explanation endpoint returns persisted contributors
    exp_resp = client.get(f"/predictions/{pred['id']}/explanation", headers=headers)
    assert exp_resp.status_code == 200
    assert len(exp_resp.json()["all_contributors"]) == 27

    # Batch prediction works
    batch_resp = client.post(
        "/predict/batch",
        headers=headers,
        json={
            "items": [
                {"shipping_mode": "First Class", "days_for_shipment_scheduled": 1, "type": "DEBIT"},
                {"shipping_mode": "Standard Class", "days_for_shipment_scheduled": 4, "type": "TRANSFER"},
            ]
        },
    )
    assert batch_resp.status_code == 201
    assert len(batch_resp.json()) == 2

    # Prediction history
    hist = client.get("/predictions", headers=headers)
    assert hist.status_code == 200
    assert hist.json()["total"] == 3

    # High-risk First Class shipment should have triggered at least 1 notification
    notifs = client.get("/notifications?unread_only=true", headers=headers).json()
    assert len(notifs) >= 1
    mark = client.put(f"/notifications/{notifs[0]['id']}/read", headers=headers)
    assert mark.status_code == 200
    assert mark.json()["is_read"] is True


def test_mlops_monitoring_and_pipeline_event_notification(client: TestClient):
    admin_token = _login(client, "admin@example.com", "StrongPass123!")
    headers = {"Authorization": f"Bearer {admin_token}"}

    assert client.get("/mlops/models", headers=headers).status_code == 200
    assert client.get("/mlops/experiments", headers=headers).status_code == 200
    assert client.get("/mlops/pipelines", headers=headers).status_code == 200

    evt = client.post(
        "/mlops/pipelines/event",
        headers=headers,
        json={
            "pipeline_name": "logipredict-mlops-training-pipeline",
            "status": "failed",
            "error_message": "Simulated Prefect failure for test",
        },
    )
    assert evt.status_code == 201

    notifs = client.get("/notifications", headers=headers).json()
    assert any(n["event_type"] == "pipeline_failed" for n in notifs)
