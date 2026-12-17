"""HTTP adapter and durable outbox for the separate local audit-chain API."""

from __future__ import annotations

import json
import logging
from typing import Any, Optional

import httpx
from sqlalchemy.orm import Session

import config
from models import BlockchainSyncEvent, InventoryItem, Shipment

logger = logging.getLogger(__name__)

SUPPORTED_INVENTORY_EVENTS = {
    "STOCKOUT_PREDICTED",
    "RESTOCK_RECOMMENDED",
    "RESTOCK_APPROVED",
    "PURCHASE_ORDER_CREATED",
    "RESTOCK_RECEIVED",
    "STOCK_CONSUMED",
    "STOCK_IN",
}


class BlockchainAppUnavailableError(RuntimeError):
    """Raised when the separate blockchain application is unavailable."""


class BlockchainAppClient:
    """HTTP client for the existing local hash-chain FastAPI application."""

    def __init__(
        self,
        *,
        base_url: Optional[str] = None,
        timeout: Optional[float] = None,
        transport: Optional[httpx.BaseTransport] = None,
    ) -> None:
        self.base_url = (base_url or config.BLOCKCHAIN_API_URL).strip().rstrip("/")
        self.timeout = (
            timeout
            if timeout is not None
            else config.BLOCKCHAIN_API_TIMEOUT_SECONDS
        )
        self.transport = transport

    def is_configured(self) -> bool:
        return bool(self.base_url)

    def _request(
        self,
        method: str,
        path: str,
        *,
        json_payload: Optional[dict[str, Any]] = None,
    ) -> dict[str, Any]:
        if not self.is_configured():
            raise BlockchainAppUnavailableError(
                "BLOCKCHAIN_API_URL is not configured."
            )

        endpoint = f"{self.base_url}{path}"
        try:
            with httpx.Client(
                timeout=self.timeout,
                transport=self.transport,
            ) as client:
                response = client.request(
                    method,
                    endpoint,
                    json=json_payload,
                )
                response.raise_for_status()
                data = response.json()
        except (httpx.HTTPError, ValueError) as exc:
            raise BlockchainAppUnavailableError(
                f"Blockchain application request failed for '{endpoint}': {exc}"
            ) from exc

        if not isinstance(data, dict):
            raise BlockchainAppUnavailableError(
                f"Blockchain application returned a non-object response from '{endpoint}'."
            )
        return data

    def health(self) -> dict[str, Any]:
        return self._request("GET", "/health")

    def get_blocks(self) -> dict[str, Any]:
        return self._request("GET", "/blockchain/blocks")

    def verify(self) -> dict[str, Any]:
        return self._request("GET", "/blockchain/verify")

    def get_shipment_history(self, shipment_id: str) -> dict[str, Any]:
        return self._request(
            "GET",
            f"/shipments/{shipment_id}/history",
        )

    def get_inventory_history(self, product_id: str) -> dict[str, Any]:
        return self._request(
            "GET",
            f"/inventory/{product_id}/history",
        )

    def create_shipment(self, payload: dict[str, Any]) -> dict[str, Any]:
        return self._request("POST", "/shipments", json_payload=payload)

    def update_shipment_status(
        self,
        shipment_id: str,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        return self._request(
            "POST",
            f"/shipments/{shipment_id}/status",
            json_payload=payload,
        )

    def record_inventory_event(
        self,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        return self._request(
            "POST",
            "/inventory/events",
            json_payload=payload,
        )


blockchain_app_client = BlockchainAppClient()


def serialize_blockchain_event(event: BlockchainSyncEvent) -> dict[str, Any]:
    payload = json.loads(event.payload_json)
    response = json.loads(event.response_json) if event.response_json else None
    return {
        "id": event.id,
        "operation": event.operation,
        "entity_type": event.entity_type,
        "entity_id": event.entity_id,
        "payload": payload,
        "status": event.status,
        "attempts": event.attempts,
        "last_error": event.last_error,
        "response": response,
        "created_at": event.created_at,
        "updated_at": event.updated_at,
    }


def enqueue_blockchain_event(
    db: Session,
    *,
    operation: str,
    entity_type: str,
    entity_id: str,
    payload: dict[str, Any],
) -> BlockchainSyncEvent:
    event = BlockchainSyncEvent(
        operation=operation,
        entity_type=entity_type,
        entity_id=entity_id,
        payload_json=json.dumps(payload, sort_keys=True),
        status="PENDING",
        attempts=0,
    )
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def process_blockchain_event(
    db: Session,
    event: BlockchainSyncEvent,
) -> BlockchainSyncEvent:
    event.attempts += 1
    event.status = "PENDING"
    event.last_error = None
    db.commit()

    payload = json.loads(event.payload_json)
    try:
        if event.operation == "SHIPMENT_CREATED":
            response = blockchain_app_client.create_shipment(payload)
        elif event.operation == "SHIPMENT_STATUS_UPDATED":
            response = blockchain_app_client.update_shipment_status(
                event.entity_id,
                payload,
            )
        elif event.operation == "INVENTORY_EVENT":
            response = blockchain_app_client.record_inventory_event(payload)
        else:
            raise BlockchainAppUnavailableError(
                f"Unsupported blockchain sync operation '{event.operation}'."
            )
    except (BlockchainAppUnavailableError, json.JSONDecodeError) as exc:
        event.status = "FAILED"
        event.last_error = str(exc)
        db.commit()
        db.refresh(event)
        logger.warning(
            "Blockchain sync event %s failed: %s",
            event.id,
            exc,
        )
        return event

    event.status = "SENT"
    event.response_json = json.dumps(response, sort_keys=True)
    event.last_error = None
    db.commit()
    db.refresh(event)
    return event


def enqueue_and_process(
    db: Session,
    *,
    operation: str,
    entity_type: str,
    entity_id: str,
    payload: dict[str, Any],
) -> BlockchainSyncEvent:
    event = enqueue_blockchain_event(
        db,
        operation=operation,
        entity_type=entity_type,
        entity_id=entity_id,
        payload=payload,
    )
    return process_blockchain_event(db, event)


def is_blockchain_app_sync_enabled() -> bool:
    return bool(
        config.BLOCKCHAIN_APP_ENABLED
        and blockchain_app_client.is_configured()
    )


def sync_shipment_created(
    db: Session,
    shipment: Shipment,
) -> Optional[BlockchainSyncEvent]:
    if not is_blockchain_app_sync_enabled():
        return None
    return enqueue_and_process(
        db,
        operation="SHIPMENT_CREATED",
        entity_type="SHIPMENT",
        entity_id=shipment.shipment_id,
        payload={
            "shipment_id": shipment.shipment_id,
            "product_name": shipment.product_name,
            "supplier": shipment.supplier,
            "origin": shipment.origin,
            "destination": shipment.destination,
            "expected_delivery": shipment.expected_delivery.isoformat(),
        },
    )


def sync_shipment_status(
    db: Session,
    shipment: Shipment,
    *,
    note: Optional[str] = None,
) -> Optional[BlockchainSyncEvent]:
    if not is_blockchain_app_sync_enabled():
        return None
    return enqueue_and_process(
        db,
        operation="SHIPMENT_STATUS_UPDATED",
        entity_type="SHIPMENT",
        entity_id=shipment.shipment_id,
        payload={
            "status": shipment.status,
            "updated_by": "KiranaMate backend",
            "note": note,
        },
    )


def sync_inventory_event(
    db: Session,
    *,
    event_type: str,
    item: InventoryItem,
    quantity: Optional[float],
    reason: Optional[str] = None,
    details: Optional[dict[str, Any]] = None,
) -> Optional[BlockchainSyncEvent]:
    if not is_blockchain_app_sync_enabled():
        return None
    if event_type not in SUPPORTED_INVENTORY_EVENTS:
        raise ValueError(f"Unsupported inventory blockchain event: {event_type}")

    return enqueue_and_process(
        db,
        operation="INVENTORY_EVENT",
        entity_type="INVENTORY",
        entity_id=item.product_id,
        payload={
            "event_type": event_type,
            "product_id": item.product_id,
            "product_name": item.product_name,
            "quantity": quantity,
            "unit": item.unit,
            "supplier_id": item.supplier_id,
            "recorded_by": "KiranaMate backend",
            "details": {
                "reason": reason,
                "current_stock": item.current_stock,
                "incoming_stock": item.incoming_stock,
                "minimum_stock_level": item.minimum_stock_level,
                "safety_stock": item.safety_stock,
                **(details or {}),
            },
        },
    )


def retry_blockchain_event(
    db: Session,
    event_id: int,
) -> BlockchainSyncEvent:
    event = db.get(BlockchainSyncEvent, event_id)
    if event is None:
        raise LookupError(f"Blockchain sync event {event_id} was not found.")
    event.status = "PENDING"
    event.last_error = None
    db.commit()
    db.refresh(event)
    return process_blockchain_event(db, event)


def list_blockchain_events(db: Session) -> list[dict[str, Any]]:
    rows = (
        db.query(BlockchainSyncEvent)
        .order_by(
            BlockchainSyncEvent.created_at.desc(),
            BlockchainSyncEvent.id.desc(),
        )
        .all()
    )
    return [serialize_blockchain_event(row) for row in rows]


def get_blockchain_status(db: Session) -> dict[str, Any]:
    rows = db.query(BlockchainSyncEvent).all()
    counts = {"PENDING": 0, "SENT": 0, "FAILED": 0}
    for row in rows:
        counts[row.status] = counts.get(row.status, 0) + 1

    configured = blockchain_app_client.is_configured()
    enabled = config.BLOCKCHAIN_APP_ENABLED
    external_status: dict[str, Any] = {
        "configured": configured,
        "enabled": enabled,
        "status": (
            "disabled"
            if not enabled
            else "unavailable"
            if not configured
            else "unknown"
        ),
        "service_url": blockchain_app_client.base_url or None,
    }
    if enabled and configured:
        try:
            external_status.update(blockchain_app_client.health())
            external_status["status"] = "available"
        except BlockchainAppUnavailableError as exc:
            external_status["status"] = "unavailable"
            external_status["error"] = str(exc)

    return {
        **external_status,
        "sync_counts": counts,
        "recent_events": list_blockchain_events(db)[:10],
    }
