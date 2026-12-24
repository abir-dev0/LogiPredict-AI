"""Notification retrieval and read-acknowledgement endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from backend.app.core.security import get_current_user
from backend.app.db.base import utcnow
from backend.app.db.session import get_db
from backend.app.models.ml_ops import Notification
from backend.app.models.user import User
from backend.app.schemas.prediction import NotificationResponse

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=list[NotificationResponse])
def list_notifications(
    unread_only: bool = Query(default=False),
    severity: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[NotificationResponse]:
    query = db.query(Notification)
    if unread_only:
        query = query.filter(Notification.is_read.is_(False))
    if severity:
        query = query.filter(Notification.severity == severity)
    rows = query.order_by(Notification.created_at.desc()).limit(limit).all()
    return [NotificationResponse.model_validate(r) for r in rows]


@router.put("/{notification_id}/read", response_model=NotificationResponse)
def mark_notification_read(
    notification_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> NotificationResponse:
    notif = db.query(Notification).filter(Notification.id == notification_id).first()
    if notif is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found.")
    notif.is_read = True
    notif.read_at = utcnow()
    db.commit()
    db.refresh(notif)
    return NotificationResponse.model_validate(notif)
