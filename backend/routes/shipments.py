"""Shipment CRUD, status updates, history, verification, and prediction routes."""

from __future__ import annotations

import logging
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from database import get_db
from models import ShipmentStatus
from schemas import (
    BlockchainVerificationResponse,
    MLPredictionResponse,
    ShipmentCreate,
    ShipmentHistoryResponse,
    ShipmentListResponse,
    ShipmentResponse,
    ShipmentStatusUpdate,
)
from services import shipment_service
from services.blockchain_service import blockchain_adapter
from services.blockchain_app_service import (
    sync_inventory_event,
    sync_shipment_created,
    sync_shipment_status,
)
from services.ml_service import ml_adapter
from websocket_manager import ws_manager
from services.inventory_service import (
    get_item_by_product_id,
    receive_delivered_shipment,
)

router = APIRouter(prefix="/api/shipments", tags=["Shipments"])
logger = logging.getLogger(__name__)


@router.get(
    "",
    response_model=ShipmentListResponse,
    summary="List shipments with optional filters",
)
def list_shipments(
    status_filter: Optional[ShipmentStatus] = Query(
        default=None, alias="status", description="Filter by shipment status"
    ),
    supplier: Optional[str] = Query(default=None, description="Filter by supplier name"),
    origin: Optional[str] = Query(default=None, description="Filter by origin"),
    destination: Optional[str] = Query(default=None, description="Filter by destination"),
    search: Optional[str] = Query(
        default=None, description="Search across shipment_id, product_name, supplier, origin, destination"
    ),
    skip: int = Query(default=0, ge=0, description="Pagination offset"),
    limit: int = Query(default=100, ge=1, le=500, description="Maximum records to return"),
    db: Session = Depends(get_db),
) -> ShipmentListResponse:
    total, items = shipment_service.list_shipments(
        db=db,
        status_filter=status_filter,
        supplier=supplier,
        origin=origin,
        destination=destination,
        search=search,
        skip=skip,
        limit=limit,
    )
    return ShipmentListResponse(
        total=total,
        items=[ShipmentResponse.model_validate(item) for item in items],
    )


@router.post(
    "",
    response_model=ShipmentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new shipment",
)
async def create_shipment(
    payload: ShipmentCreate,
    db: Session = Depends(get_db),
) -> ShipmentResponse:
    shipment, history = shipment_service.create_shipment(db, payload)
    response_obj = ShipmentResponse.model_validate(shipment)

    try:
        sync_shipment_created(db, shipment)
    except Exception as exc:
        logger.exception("Failed to enqueue shipment creation blockchain sync: %s", exc)

    await ws_manager.broadcast(
        event="shipment_created",
        data={
            "shipment": shipment_service.serialize_shipment(shipment),
            "history": shipment_service.serialize_history(history),
        },
    )
    return response_obj


@router.get(
    "/{id}",
    response_model=ShipmentResponse,
    summary="Retrieve a single shipment by shipment_id (e.g. KM-1024) or numeric id",
)
def get_shipment(id: str, db: Session = Depends(get_db)) -> ShipmentResponse:
    shipment = shipment_service.get_shipment_by_identifier(db, id)
    return ShipmentResponse.model_validate(shipment)


@router.patch(
    "/{id}/status",
    response_model=ShipmentResponse,
    summary="Update shipment status and record timestamped history",
)
async def update_shipment_status(
    id: str,
    payload: ShipmentStatusUpdate,
    db: Session = Depends(get_db),
) -> ShipmentResponse:
    shipment, history = shipment_service.update_shipment_status(db, id, payload)
    inventory_event = None
    if shipment.status == "DELIVERED":
        inventory_event = receive_delivered_shipment(db, shipment.shipment_id)
    response_obj = ShipmentResponse.model_validate(shipment)

    try:
        sync_shipment_status(db, shipment, note=payload.remarks)
    except Exception as exc:
        logger.exception("Failed to enqueue shipment status blockchain sync: %s", exc)

    if inventory_event:
        try:
            item = get_item_by_product_id(db, inventory_event["product_id"])
            sync_inventory_event(
                db,
                event_type="STOCK_IN",
                item=item,
                quantity=inventory_event["quantity_received"],
                reason="Delivered shipment received",
                details={"shipment_id": inventory_event["shipment_id"]},
            )
            if item.current_stock <= item.minimum_stock_level:
                alert_type = (
                    "STOCKOUT" if item.current_stock <= 0 else "LOW_STOCK"
                )
                await ws_manager.broadcast(
                    "inventory_alert",
                    {
                        "product_id": item.product_id,
                        "product_name": item.product_name,
                        "alert_type": alert_type,
                        "severity": (
                            "CRITICAL" if alert_type == "STOCKOUT" else "WARNING"
                        ),
                        "current_stock": item.current_stock,
                        "minimum_stock_level": item.minimum_stock_level,
                        "unit": item.unit,
                        "supplier_id": item.supplier_id,
                    },
                )
        except Exception as exc:
            logger.exception("Failed to enqueue delivered inventory blockchain sync: %s", exc)

    await ws_manager.broadcast(
        event="shipment_status_updated",
        data={
            "shipment": shipment_service.serialize_shipment(shipment),
            "history": shipment_service.serialize_history(history),
        },
    )
    if inventory_event:
        await ws_manager.broadcast(event="inventory_updated", data=inventory_event)
    return response_obj


@router.get(
    "/{id}/history",
    response_model=list[ShipmentHistoryResponse],
    summary="Get timestamped tracking history for a shipment",
)
def get_shipment_history(
    id: str, db: Session = Depends(get_db)
) -> list[ShipmentHistoryResponse]:
    entries = shipment_service.get_shipment_history(db, id)
    return [ShipmentHistoryResponse.model_validate(entry) for entry in entries]


@router.get(
    "/{id}/verification",
    response_model=BlockchainVerificationResponse,
    summary="Verify shipment status via Member 3 blockchain adapter",
)
def verify_shipment_blockchain(
    id: str, db: Session = Depends(get_db)
) -> BlockchainVerificationResponse:
    shipment = shipment_service.get_shipment_by_identifier(db, id)
    return blockchain_adapter.verify_shipment(shipment)


@router.get(
    "/{id}/prediction",
    response_model=MLPredictionResponse,
    summary="Get shipment delay prediction via Member 4 ML adapter",
)
async def predict_shipment_delay(
    id: str, db: Session = Depends(get_db)
) -> MLPredictionResponse:
    shipment = shipment_service.get_shipment_by_identifier(db, id)
    return await ml_adapter.predict_delay(shipment)
