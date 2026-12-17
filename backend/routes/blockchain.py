"""Proxy and durable synchronization routes for the separate audit-chain API."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from schemas import BlockchainInventoryEventRequest
from services import blockchain_app_service
from services.shipment_service import get_shipment_by_identifier

router = APIRouter(prefix="/api/blockchain", tags=["Blockchain audit chain"])


@router.get("/status")
def status(db: Session = Depends(get_db)) -> dict:
    return blockchain_app_service.get_blockchain_status(db)


@router.get("/blocks")
def blocks() -> dict:
    try:
        return blockchain_app_service.blockchain_app_client.get_blocks()
    except blockchain_app_service.BlockchainAppUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/verify")
def verify() -> dict:
    try:
        return blockchain_app_service.blockchain_app_client.verify()
    except blockchain_app_service.BlockchainAppUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/shipments/{shipment_id}/history")
def shipment_history(shipment_id: str) -> dict:
    try:
        return blockchain_app_service.blockchain_app_client.get_shipment_history(
            shipment_id
        )
    except blockchain_app_service.BlockchainAppUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/inventory/{product_id}/history")
def inventory_history(product_id: str) -> dict:
    try:
        return blockchain_app_service.blockchain_app_client.get_inventory_history(
            product_id
        )
    except blockchain_app_service.BlockchainAppUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/shipments/{shipment_id}/sync")
def sync_shipment(
    shipment_id: str,
    db: Session = Depends(get_db),
) -> dict:
    shipment = get_shipment_by_identifier(db, shipment_id)
    event = blockchain_app_service.sync_shipment_created(db, shipment)
    if event is None:
        raise HTTPException(
            status_code=503,
            detail="Blockchain application sync is disabled or not configured.",
        )
    return blockchain_app_service.serialize_blockchain_event(event)


@router.post("/inventory/events")
def record_inventory_event(
    payload: BlockchainInventoryEventRequest,
    db: Session = Depends(get_db),
) -> dict:
    if not blockchain_app_service.is_blockchain_app_sync_enabled():
        raise HTTPException(
            status_code=503,
            detail="Blockchain application sync is disabled or not configured.",
        )
    event = blockchain_app_service.enqueue_and_process(
        db,
        operation="INVENTORY_EVENT",
        entity_type="INVENTORY",
        entity_id=payload.product_id,
        payload=payload.model_dump(),
    )
    return blockchain_app_service.serialize_blockchain_event(event)


@router.get("/sync-events")
def sync_events(db: Session = Depends(get_db)) -> dict:
    items = blockchain_app_service.list_blockchain_events(db)
    return {"count": len(items), "items": items}


@router.post("/sync-events/{event_id}/retry")
def retry_sync_event(
    event_id: int,
    db: Session = Depends(get_db),
) -> dict:
    try:
        event = blockchain_app_service.retry_blockchain_event(db, event_id)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return blockchain_app_service.serialize_blockchain_event(event)
