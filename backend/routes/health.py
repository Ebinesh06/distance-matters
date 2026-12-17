"""Health check endpoint."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter

from database import check_db_connection
from schemas import HealthResponse
from services.blockchain_service import blockchain_adapter
from services.ml_service import ml_adapter
from websocket_manager import ws_manager

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse, summary="Health and adapter readiness check")
def health_check() -> HealthResponse:
    """Return service health, database status, WebSocket count, and module adapter readiness."""
    db_ok = check_db_connection()
    return HealthResponse(
        status="ok" if db_ok else "degraded",
        service="KiranaMate Smart Shipment Tracker API",
        database="connected" if db_ok else "disconnected",
        websocket_connections=ws_manager.active_count,
        adapters={
            "blockchain": blockchain_adapter.status_summary(),
            "ml": ml_adapter.status_summary(),
        },
        timestamp=datetime.now(timezone.utc),
    )
