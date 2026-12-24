"""Prediction and SHAP explainability API endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload

from backend.app.core.security import get_current_user, require_roles
from backend.app.db.session import get_db
from backend.app.models.ml_ops import ModelVersion, Prediction, PredictionExplanation
from backend.app.models.shipment import Shipment
from backend.app.models.user import User
from backend.app.schemas.prediction import (
    BatchPredictionRequest,
    PaginatedPredictions,
    PredictionExplanationResponse,
    PredictionInput,
    PredictionResponse,
    ShapContributor,
)
from backend.app.services.ml_service import ml_service
from backend.app.services.notification_service import create_notification

router = APIRouter(tags=["Predictions & Explainability"])


def _persist_single_prediction(
    db: Session,
    payload: PredictionInput,
    current_user: User,
) -> PredictionResponse:
    shipment: Shipment | None = None
    source_obj: PredictionInput | Shipment = payload

    if payload.shipment_id is not None:
        shipment = db.query(Shipment).filter(Shipment.id == payload.shipment_id).first()
        if shipment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Shipment {payload.shipment_id} not found.",
            )
        source_obj = shipment

    result = ml_service.predict_and_explain(source_obj)

    active_model = (
        db.query(ModelVersion)
        .filter(ModelVersion.status == "promoted")
        .order_by(ModelVersion.trained_at.desc())
        .first()
    )

    pred = Prediction(
        shipment_id=shipment.id if shipment else None,
        model_version_id=active_model.id if active_model else None,
        requested_by_id=current_user.id,
        predicted_late=result["predicted_late"],
        late_probability=result["late_probability"],
        risk_level=result["risk_level"],
        estimated_duration_days=result["estimated_duration_days"],
        decision_threshold=result["decision_threshold"],
        input_snapshot=result["input_snapshot"],
    )
    db.add(pred)
    db.flush()

    exp = PredictionExplanation(
        prediction_id=pred.id,
        base_value=result["explanation"]["base_value"],
        shap_sum=result["explanation"]["shap_sum"],
        top_contributors=result["explanation"]["top_contributors"],
        all_contributors=result["explanation"]["all_contributors"],
    )
    db.add(exp)
    db.flush()

    if result["risk_level"] == "high":
        target_label = f"Shipment #{shipment.id}" if shipment else f"{result['input_snapshot'].get('Order Country', 'Order')}"
        create_notification(
            db,
            event_type="high_risk_shipment",
            severity="critical",
            title=f"High Delay Risk Detected ({target_label})",
            message=(
                f"{target_label} via {result['input_snapshot'].get('Shipping Mode')} "
                f"has {result['late_probability'] * 100:.1f}% predicted late-delivery probability."
            ),
            user_id=current_user.id,
            shipment_id=shipment.id if shipment else None,
            prediction_id=pred.id,
            extra_data={
                "late_probability": result["late_probability"],
                "shipping_mode": result["input_snapshot"].get("Shipping Mode"),
                "order_region": result["input_snapshot"].get("Order Region"),
            },
        )

    db.commit()
    db.refresh(pred)

    return PredictionResponse(
        id=pred.id,
        shipment_id=pred.shipment_id,
        model_version_id=pred.model_version_id,
        predicted_late=pred.predicted_late,
        late_probability=pred.late_probability,
        risk_level=pred.risk_level,
        estimated_duration_days=pred.estimated_duration_days,
        decision_threshold=pred.decision_threshold,
        created_at=pred.created_at,
        top_contributors=[ShapContributor(**c) for c in exp.top_contributors],
    )


@router.post("/predict/delay", response_model=PredictionResponse, status_code=status.HTTP_201_CREATED)
def predict_delay(
    payload: PredictionInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "operator", "analyst"])),
) -> PredictionResponse:
    return _persist_single_prediction(db, payload, current_user)


@router.post("/predict/batch", response_model=list[PredictionResponse], status_code=status.HTTP_201_CREATED)
def predict_batch(
    payload: BatchPredictionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "operator", "analyst"])),
) -> list[PredictionResponse]:
    return [_persist_single_prediction(db, item, current_user) for item in payload.items]


@router.get("/predictions", response_model=PaginatedPredictions)
def list_predictions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    risk_level: str | None = Query(default=None),
    shipment_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> PaginatedPredictions:
    query = db.query(Prediction).options(joinedload(Prediction.explanation))
    if risk_level:
        query = query.filter(Prediction.risk_level == risk_level)
    if shipment_id is not None:
        query = query.filter(Prediction.shipment_id == shipment_id)

    total = query.count()
    rows = (
        query.order_by(Prediction.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    items = [
        PredictionResponse(
            id=r.id,
            shipment_id=r.shipment_id,
            model_version_id=r.model_version_id,
            predicted_late=r.predicted_late,
            late_probability=r.late_probability,
            risk_level=r.risk_level,
            estimated_duration_days=r.estimated_duration_days,
            decision_threshold=r.decision_threshold,
            created_at=r.created_at,
            top_contributors=[
                ShapContributor(**c) for c in (r.explanation.top_contributors if r.explanation else [])
            ],
        )
        for r in rows
    ]
    return PaginatedPredictions(items=items, total=total, page=page, page_size=page_size)


@router.get("/predictions/{prediction_id}/explanation", response_model=PredictionExplanationResponse)
def get_prediction_explanation(
    prediction_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> PredictionExplanationResponse:
    exp = (
        db.query(PredictionExplanation)
        .filter(PredictionExplanation.prediction_id == prediction_id)
        .first()
    )
    if exp is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"SHAP explanation for prediction {prediction_id} not found.",
        )
    return PredictionExplanationResponse.model_validate(exp)
