"""Analytics aggregation endpoints powered strictly by persisted PostgreSQL records."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import case, func
from sqlalchemy.orm import Session

from backend.app.core.security import get_current_user
from backend.app.db.session import get_db
from backend.app.models.ml_ops import Notification, Prediction
from backend.app.models.shipment import Shipment
from backend.app.models.user import User

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/dashboard")
def get_dashboard_kpis(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    total_shipments = db.query(func.count(Shipment.id)).scalar() or 0
    delivered_shipments = (
        db.query(func.count(Shipment.id))
        .filter(Shipment.delivery_status.in_(["Advance shipping", "Shipping on time", "Late delivery"]))
        .scalar()
        or 0
    )
    delayed_shipments = (
        db.query(func.count(Shipment.id))
        .filter(
            (Shipment.delivery_status == "Late delivery")
            | (Shipment.late_delivery_risk_actual == 1)
        )
        .scalar()
        or 0
    )
    on_time_count = (
        db.query(func.count(Shipment.id))
        .filter(Shipment.delivery_status.in_(["Advance shipping", "Shipping on time"]))
        .scalar()
        or 0
    )
    on_time_rate = (on_time_count / delivered_shipments) if delivered_shipments > 0 else 0.0

    avg_duration = (
        db.query(func.avg(Shipment.days_for_shipping_real))
        .filter(Shipment.days_for_shipping_real.isnot(None))
        .scalar()
    )
    predicted_high_risk = (
        db.query(func.count(Prediction.id))
        .filter(Prediction.risk_level == "high")
        .scalar()
        or 0
    )
    total_predictions = db.query(func.count(Prediction.id)).scalar() or 0
    unread_notifications = (
        db.query(func.count(Notification.id))
        .filter(Notification.is_read.is_(False))
        .scalar()
        or 0
    )

    return {
        "total_shipments": int(total_shipments),
        "delivered_shipments": int(delivered_shipments),
        "delayed_shipments": int(delayed_shipments),
        "on_time_delivery_rate": round(float(on_time_rate), 4),
        "predicted_high_risk_shipments": int(predicted_high_risk),
        "total_predictions": int(total_predictions),
        "average_shipping_duration": round(float(avg_duration), 2) if avg_duration is not None else 0.0,
        "unread_notifications": int(unread_notifications),
    }


@router.get("/delays")
def get_delay_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    status_rows = (
        db.query(Shipment.delivery_status, func.count(Shipment.id))
        .group_by(Shipment.delivery_status)
        .all()
    )
    by_status = [{"delivery_status": st, "count": int(cnt)} for st, cnt in status_rows]

    # Monthly trend (works across both PostgreSQL and SQLite)
    rows = db.query(
        Shipment.order_date,
        Shipment.late_delivery_risk_actual,
        Shipment.delivery_status,
        Shipment.sales,
    ).all()
    monthly_map: dict[str, dict] = {}
    for order_dt, late_flag, status_str, sales in rows:
        ym = order_dt.strftime("%Y-%m") if order_dt else "unknown"
        bucket = monthly_map.setdefault(
            ym, {"month": ym, "shipments": 0, "delayed": 0, "total_sales": 0.0}
        )
        bucket["shipments"] += 1
        if late_flag == 1 or status_str == "Late delivery":
            bucket["delayed"] += 1
        bucket["total_sales"] += float(sales or 0.0)

    monthly_trend = []
    for ym in sorted(monthly_map.keys()):
        b = monthly_map[ym]
        b["late_rate"] = round(b["delayed"] / b["shipments"], 4) if b["shipments"] else 0.0
        b["total_sales"] = round(b["total_sales"], 2)
        monthly_trend.append(b)

    return {
        "by_delivery_status": by_status,
        "monthly_trend": monthly_trend,
    }


@router.get("/regions")
def get_region_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    late_expr = case(
        (
            (Shipment.delivery_status == "Late delivery")
            | (Shipment.late_delivery_risk_actual == 1),
            1,
        ),
        else_=0,
    )
    market_rows = (
        db.query(
            Shipment.market,
            func.count(Shipment.id).label("shipments"),
            func.sum(late_expr).label("delayed"),
            func.sum(Shipment.sales).label("total_sales"),
        )
        .group_by(Shipment.market)
        .order_by(func.count(Shipment.id).desc())
        .all()
    )
    region_rows = (
        db.query(
            Shipment.order_region,
            func.count(Shipment.id).label("shipments"),
            func.sum(late_expr).label("delayed"),
            func.avg(Shipment.days_for_shipping_real).label("avg_duration"),
        )
        .group_by(Shipment.order_region)
        .order_by(func.count(Shipment.id).desc())
        .all()
    )

    return {
        "by_market": [
            {
                "market": m,
                "shipments": int(cnt),
                "delayed": int(d or 0),
                "late_rate": round(float(d or 0) / cnt, 4) if cnt else 0.0,
                "total_sales": round(float(s or 0.0), 2),
            }
            for m, cnt, d, s in market_rows
        ],
        "by_region": [
            {
                "order_region": reg,
                "shipments": int(cnt),
                "delayed": int(d or 0),
                "late_rate": round(float(d or 0) / cnt, 4) if cnt else 0.0,
                "avg_shipping_days": round(float(avg_d), 2) if avg_d is not None else 0.0,
            }
            for reg, cnt, d, avg_d in region_rows
        ],
    }


@router.get("/shipping-modes")
def get_shipping_mode_analytics(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> dict:
    late_expr = case(
        (
            (Shipment.delivery_status == "Late delivery")
            | (Shipment.late_delivery_risk_actual == 1),
            1,
        ),
        else_=0,
    )
    rows = (
        db.query(
            Shipment.shipping_mode,
            func.count(Shipment.id).label("shipments"),
            func.sum(late_expr).label("delayed"),
            func.avg(Shipment.days_for_shipment_scheduled).label("avg_scheduled_days"),
            func.avg(Shipment.days_for_shipping_real).label("avg_real_days"),
        )
        .group_by(Shipment.shipping_mode)
        .order_by(func.count(Shipment.id).desc())
        .all()
    )
    return {
        "shipping_modes": [
            {
                "shipping_mode": mode,
                "shipments": int(cnt),
                "delayed": int(d or 0),
                "late_rate": round(float(d or 0) / cnt, 4) if cnt else 0.0,
                "avg_scheduled_days": round(float(sched or 0.0), 2),
                "avg_real_days": round(float(real_d), 2) if real_d is not None else 0.0,
            }
            for mode, cnt, d, sched, real_d in rows
        ]
    }
