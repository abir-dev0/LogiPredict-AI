"""Notification persistence and Node-RED webhook dispatch service."""

from __future__ import annotations

from typing import Any

import httpx
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.ml_ops import Notification


def dispatch_nodered_webhook(event_payload: dict[str, Any]) -> bool:
    """Send operational event to Node-RED webhook if configured; fail safely without blocking API."""
    url = (settings.node_red_webhook_url or "").strip()
    if not url:
        return False
    try:
        with httpx.Client(timeout=2.0) as client:
            resp = client.post(url, json=event_payload)
            return 200 <= resp.status_code < 300
    except Exception:
        return False


def create_notification(
    db: Session,
    *,
    event_type: str,
    severity: str,
    title: str,
    message: str,
    user_id: int | None = None,
    shipment_id: int | None = None,
    prediction_id: int | None = None,
    extra_data: dict[str, Any] | None = None,
    emit_webhook: bool = True,
) -> Notification:
    """Persist a notification in DB and optionally forward to Node-RED."""
    notif = Notification(
        user_id=user_id,
        shipment_id=shipment_id,
        prediction_id=prediction_id,
        event_type=event_type,
        severity=severity,
        title=title,
        message=message,
        extra_data=extra_data or {},
    )
    db.add(notif)
    db.flush()

    if emit_webhook:
        dispatch_nodered_webhook(
            {
                "notification_id": notif.id,
                "event_type": event_type,
                "severity": severity,
                "title": title,
                "message": message,
                "shipment_id": shipment_id,
                "prediction_id": prediction_id,
                "extra_data": extra_data or {},
            }
        )
    return notif
