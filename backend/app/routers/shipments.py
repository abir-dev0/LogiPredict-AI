"""Shipment CRUD, filtering, search, and pagination endpoints."""

from __future__ import annotations

import math

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from backend.app.core.security import get_current_user, require_roles
from backend.app.db.base import utcnow
from backend.app.db.session import get_db
from backend.app.models.shipment import Shipment
from backend.app.models.user import User
from backend.app.schemas.shipment import (
    PaginatedShipments,
    ShipmentCreate,
    ShipmentResponse,
    ShipmentUpdate,
)

router = APIRouter(prefix="/shipments", tags=["Shipments"])


@router.get("", response_model=PaginatedShipments)
def list_shipments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None),
    shipping_mode: str | None = Query(default=None),
    market: str | None = Query(default=None),
    order_region: str | None = Query(default=None),
    delivery_status: str | None = Query(default=None),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> PaginatedShipments:
    query = db.query(Shipment)

    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Shipment.external_order_id.ilike(term),
                Shipment.order_country.ilike(term),
                Shipment.order_city.ilike(term),
                Shipment.product_name.ilike(term),
                Shipment.category_name.ilike(term),
            )
        )
    if shipping_mode:
        query = query.filter(Shipment.shipping_mode == shipping_mode)
    if market:
        query = query.filter(Shipment.market == market)
    if order_region:
        query = query.filter(Shipment.order_region == order_region)
    if delivery_status:
        query = query.filter(Shipment.delivery_status == delivery_status)

    total = query.count()
    pages = max(1, math.ceil(total / page_size))
    rows = (
        query.order_by(Shipment.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return PaginatedShipments(
        items=[ShipmentResponse.model_validate(r) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
        pages=pages,
    )


@router.post("", response_model=ShipmentResponse, status_code=status.HTTP_201_CREATED)
def create_shipment(
    payload: ShipmentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(["admin", "operator"])),
) -> ShipmentResponse:
    data = payload.model_dump()
    if data.get("order_date") is None:
        data["order_date"] = utcnow()
    shipment = Shipment(**data, created_by_id=current_user.id)
    db.add(shipment)
    db.commit()
    db.refresh(shipment)
    return ShipmentResponse.model_validate(shipment)


@router.get("/{shipment_id}", response_model=ShipmentResponse)
def get_shipment(
    shipment_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> ShipmentResponse:
    shipment = db.query(Shipment).filter(Shipment.id == shipment_id).first()
    if shipment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shipment not found.")
    return ShipmentResponse.model_validate(shipment)


@router.put("/{shipment_id}", response_model=ShipmentResponse)
def update_shipment(
    shipment_id: int,
    payload: ShipmentUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin", "operator"])),
) -> ShipmentResponse:
    shipment = db.query(Shipment).filter(Shipment.id == shipment_id).first()
    if shipment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shipment not found.")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(shipment, field, val)
    db.commit()
    db.refresh(shipment)
    return ShipmentResponse.model_validate(shipment)


@router.delete("/{shipment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_shipment(
    shipment_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_roles(["admin"])),
) -> None:
    shipment = db.query(Shipment).filter(Shipment.id == shipment_id).first()
    if shipment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shipment not found.")
    db.delete(shipment)
    db.commit()
