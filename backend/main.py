"""FastAPI application entry point for KiranaMate Smart Shipment Tracker."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

import config
from database import SessionLocal, init_db
from routes.dashboard import router as dashboard_router
from routes.health import router as health_router
from routes.shipments import router as shipments_router
from routes.ai import router as ai_router
from routes.blockchain import router as blockchain_router
from routes.suppliers import router as suppliers_router
from routes.inventory import router as inventory_router, ai_router as inventory_ai_router
from services.inventory_predictor import statistical_inventory_shortage_predictor
from services.inventory_seed import seed_inventory_if_empty
from services.ml_service import register_inventory_predictor
from services.seed_data import seed_database_if_empty
from websocket_manager import ws_manager

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("kiranamate")


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Initialize SQLite tables and seed initial paper shipment data on startup."""
    init_db()
    if config.INVENTORY_FORECAST_ENABLED:
        register_inventory_predictor(statistical_inventory_shortage_predictor)
    else:
        register_inventory_predictor(None)

    db = SessionLocal()
    try:
        inserted = seed_database_if_empty(db)
        if inserted:
            logger.info("Seeded %d synthetic paper shipment records.", inserted)
        inv_inserted = seed_inventory_if_empty(db)
        if inv_inserted:
            logger.info("Seeded %d demo paper inventory items.", inv_inserted)
    finally:
        db.close()
    yield


app = FastAPI(
    title="KiranaMate Smart Shipment Tracker API",
    description=(
        "FastAPI backend for KiranaMate paper supply chain tracking with SQLite, "
        "real-time WebSockets, and modular adapters for Blockchain (Member 3) and ML (Member 4)."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

# CORS configuration for React frontend integration
allow_all_origins = "*" in config.CORS_ORIGINS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if allow_all_origins else config.CORS_ORIGINS,
    allow_credentials=not allow_all_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "error": "validation_error",
            "message": "Request validation failed.",
            "details": exc.errors(),
            "path": str(request.url.path),
        },
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": "http_error",
            "message": exc.detail,
            "path": str(request.url.path),
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s: %s", request.url.path, exc)
    return JSONResponse(
        status_code=500,
        content={
            "error": "internal_server_error",
            "message": "An unexpected internal server error occurred.",
            "path": str(request.url.path),
        },
    )


app.include_router(health_router)
app.include_router(shipments_router)
app.include_router(dashboard_router)
app.include_router(ai_router)
app.include_router(blockchain_router)
app.include_router(suppliers_router)
app.include_router(inventory_router)
app.include_router(inventory_ai_router)


@app.websocket("/ws/shipments")
async def shipments_websocket(websocket: WebSocket) -> None:
    """Real-time WebSocket stream for shipment creation and status update events."""
    await ws_manager.connect(websocket)
    try:
        await ws_manager.send_personal_message(
            websocket,
            {
                "event": "connected",
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "data": {
                    "message": "Subscribed to KiranaMate real-time shipment updates.",
                    "active_connections": ws_manager.active_count,
                },
            },
        )
        while True:
            incoming = await websocket.receive_text()
            if incoming.strip().lower() == "ping":
                await ws_manager.send_personal_message(
                    websocket,
                    {
                        "event": "pong",
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "data": {"status": "alive"},
                    },
                )
    except WebSocketDisconnect:
        await ws_manager.disconnect(websocket)
    except Exception:
        await ws_manager.disconnect(websocket)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host=config.HOST, port=config.PORT, reload=True)
