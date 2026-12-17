"""Real-time WebSocket connection manager for shipment updates."""

from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages active WebSocket subscribers and broadcasts shipment events."""

    def __init__(self) -> None:
        self._connections: list[WebSocket] = []
        self._lock = asyncio.Lock()

    @property
    def active_count(self) -> int:
        return len(self._connections)

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._connections.append(websocket)
        logger.info("WebSocket client connected (active=%d)", self.active_count)

    async def disconnect(self, websocket: WebSocket) -> None:
        async with self._lock:
            if websocket in self._connections:
                self._connections.remove(websocket)
        logger.info("WebSocket client disconnected (active=%d)", self.active_count)

    async def send_personal_message(self, websocket: WebSocket, payload: dict[str, Any]) -> None:
        await websocket.send_json(payload)

    async def broadcast(self, event: str, data: dict[str, Any]) -> None:
        """Broadcast a JSON event to all connected WebSocket clients."""
        message = {
            "event": event,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "data": data,
        }
        async with self._lock:
            targets = list(self._connections)

        disconnected: list[WebSocket] = []
        for connection in targets:
            try:
                await connection.send_json(message)
            except Exception as exc:
                logger.warning("Failed sending WS message, dropping client: %s", exc)
                disconnected.append(connection)

        if disconnected:
            async with self._lock:
                for connection in disconnected:
                    if connection in self._connections:
                        self._connections.remove(connection)


ws_manager = ConnectionManager()
