"""Business logic for shipment CRUD, tracking history, and dashboard statistics."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from models import STATUS_TO_ENUM, Shipment, ShipmentHistory, ShipmentStatus
from schemas import (
    DashboardStatsResponse,
    ShipmentCreate,
    ShipmentHistoryResponse,
    ShipmentResponse,
    ShipmentStatusUpdate,
)


def _generate_next_shipment_id(db: Session) -> str:
    """Generate next sequential KM-XXXX identifier."""
    existing_ids = db.query(Shipment.shipment_id).all()
    max_num = 1040
    for (sid,) in existing_ids:
        match = re.match(r"^KM-(\d+)$", sid.upper())
        if match:
            max_num = max(max_num, int(match.group(1)))
    return f"KM-{max_num + 1}"


def get_shipment_by_identifier(db: Session, identifier: str) -> Shipment:
    """Resolve a shipment by its string `shipment_id` (e.g. KM-1024) or numeric `id`."""
    cleaned = identifier.strip()
    shipment: Shipment | None = None

    if cleaned.isdigit():
        shipment = db.query(Shipment).filter(Shipment.id == int(cleaned)).first()

    if shipment is None:
        shipment = (
            db.query(Shipment)
            .filter(func.upper(Shipment.shipment_id) == cleaned.upper())
            .first()
        )

    if shipment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Shipment '{identifier}' was not found.",
        )
    return shipment


def list_shipments(
    db: Session,
    status_filter: Optional[ShipmentStatus] = None,
    supplier: Optional[str] = None,
    origin: Optional[str] = None,
    destination: Optional[str] = None,
    search: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
) -> tuple[int, list[Shipment]]:
    """Return total count and filtered list of shipments."""
    query = db.query(Shipment)

    if status_filter is not None:
        query = query.filter(Shipment.status == status_filter.value)
    if supplier:
        query = query.filter(Shipment.supplier.ilike(f"%{supplier.strip()}%"))
    if origin:
        query = query.filter(Shipment.origin.ilike(f"%{origin.strip()}%"))
    if destination:
        query = query.filter(Shipment.destination.ilike(f"%{destination.strip()}%"))
    if search:
        term = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Shipment.shipment_id.ilike(term),
                Shipment.product_name.ilike(term),
                Shipment.supplier.ilike(term),
                Shipment.origin.ilike(term),
                Shipment.destination.ilike(term),
            )
        )

    total = query.count()
    items = (
        query.order_by(Shipment.updated_at.desc(), Shipment.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )
    return total, items


def create_shipment(
    db: Session, payload: ShipmentCreate
) -> tuple[Shipment, ShipmentHistory]:
    """Create a new shipment and its initial timestamped history entry."""
    shipment_id = payload.shipment_id or _generate_next_shipment_id(db)

    duplicate = (
        db.query(Shipment)
        .filter(func.upper(Shipment.shipment_id) == shipment_id.upper())
        .first()
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Shipment with shipment_id '{shipment_id}' already exists.",
        )

    now = datetime.now(timezone.utc)
    status_value = payload.status.value
    status_code = STATUS_TO_ENUM[status_value]
    actual_delivery = payload.actual_delivery
    if payload.status == ShipmentStatus.DELIVERED and actual_delivery is None:
        actual_delivery = now

    shipment = Shipment(
        shipment_id=shipment_id,
        product_name=payload.product_name,
        supplier=payload.supplier,
        origin=payload.origin,
        destination=payload.destination,
        quantity=payload.quantity,
        dispatch_date=payload.dispatch_date,
        expected_delivery=payload.expected_delivery,
        status=status_value,
        status_code=status_code,
        supplier_id=payload.supplier_id,
        distance_km=payload.distance_km,
        weather=payload.weather,
        traffic=payload.traffic,
        transport_mode=payload.transport_mode,
        actual_delivery=actual_delivery,
        created_at=now,
        updated_at=now,
    )
    db.add(shipment)
    db.flush()

    history = ShipmentHistory(
        shipment_id=shipment.shipment_id,
        status=status_value,
        status_code=status_code,
        location=payload.location or payload.origin,
        remarks=payload.remarks or f"Shipment created with initial status {status_value}",
        updated_by="api",
        timestamp=now,
    )
    db.add(history)
    db.commit()
    db.refresh(shipment)
    db.refresh(history)
    return shipment, history


def update_shipment_status(
    db: Session, identifier: str, payload: ShipmentStatusUpdate
) -> tuple[Shipment, ShipmentHistory]:
    """Update a shipment's status and append an immutable history record."""
    shipment = get_shipment_by_identifier(db, identifier)

    now = datetime.now(timezone.utc)
    new_status = payload.status.value
    new_code = STATUS_TO_ENUM[new_status]

    shipment.status = new_status
    shipment.status_code = new_code
    shipment.updated_at = now
    if payload.status == ShipmentStatus.DELIVERED:
        shipment.actual_delivery = payload.actual_delivery or now
    elif payload.actual_delivery is not None:
        shipment.actual_delivery = payload.actual_delivery

    history = ShipmentHistory(
        shipment_id=shipment.shipment_id,
        status=new_status,
        status_code=new_code,
        location=payload.location or shipment.destination,
        remarks=payload.remarks or f"Status updated to {new_status}",
        updated_by=payload.updated_by or "operator",
        timestamp=now,
    )
    db.add(history)
    db.commit()
    db.refresh(shipment)
    db.refresh(history)
    return shipment, history


def get_shipment_history(db: Session, identifier: str) -> list[ShipmentHistory]:
    """Return ordered tracking history for a shipment."""
    shipment = get_shipment_by_identifier(db, identifier)
    return (
        db.query(ShipmentHistory)
        .filter(ShipmentHistory.shipment_id == shipment.shipment_id)
        .order_by(ShipmentHistory.timestamp.asc(), ShipmentHistory.id.asc())
        .all()
    )


def get_dashboard_stats(db: Session) -> DashboardStatsResponse:
    """Compute real-time aggregated dashboard statistics from SQLite."""
    total_shipments = db.query(func.count(Shipment.id)).scalar() or 0
    total_quantity = db.query(func.coalesce(func.sum(Shipment.quantity), 0)).scalar() or 0

    rows = (
        db.query(Shipment.status, func.count(Shipment.id))
        .group_by(Shipment.status)
        .all()
    )
    status_breakdown: dict[str, int] = {s.value: 0 for s in ShipmentStatus}
    for status_name, count in rows:
        status_breakdown[status_name] = int(count)

    delivered_count = status_breakdown[ShipmentStatus.DELIVERED.value]
    delayed_count = status_breakdown[ShipmentStatus.DELAYED.value]
    cancelled_count = status_breakdown[ShipmentStatus.CANCELLED.value]
    in_transit_count = status_breakdown[ShipmentStatus.IN_TRANSIT.value]
    active_shipments = (
        status_breakdown[ShipmentStatus.CREATED.value]
        + status_breakdown[ShipmentStatus.DISPATCHED.value]
        + status_breakdown[ShipmentStatus.IN_TRANSIT.value]
        + status_breakdown[ShipmentStatus.OUT_FOR_DELIVERY.value]
        + delayed_count
    )

    evaluated = delivered_count + delayed_count
    on_time_rate = round((delivered_count / evaluated) * 100, 2) if evaluated > 0 else 100.0

    recent_entries = (
        db.query(ShipmentHistory)
        .order_by(ShipmentHistory.timestamp.desc(), ShipmentHistory.id.desc())
        .limit(10)
        .all()
    )

    return DashboardStatsResponse(
        total_shipments=total_shipments,
        active_shipments=active_shipments,
        delivered_count=delivered_count,
        delayed_count=delayed_count,
        cancelled_count=cancelled_count,
        in_transit_count=in_transit_count,
        total_quantity=int(total_quantity),
        on_time_rate=on_time_rate,
        status_breakdown=status_breakdown,
        status_enum_mapping=STATUS_TO_ENUM,
        recent_updates=[ShipmentHistoryResponse.model_validate(entry) for entry in recent_entries],
    )


def serialize_shipment(shipment: Shipment) -> dict:
    """Serialize a Shipment ORM object into JSON-friendly dict for WebSocket broadcasts."""
    return ShipmentResponse.model_validate(shipment).model_dump(mode="json")


def serialize_history(history: ShipmentHistory) -> dict:
    """Serialize a ShipmentHistory ORM object into JSON-friendly dict for WebSocket broadcasts."""
    return ShipmentHistoryResponse.model_validate(history).model_dump(mode="json")
