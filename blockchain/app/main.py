from __future__ import annotations

import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field


# DATABASE
DB_PATH = Path(__file__).resolve().parent / "kiranamate.db"

app = FastAPI(
    title="KiranaMate Demo Blockchain API",
    description="Blockchain audit trail for shipment and inventory events.",
    version="3.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


SHIPMENT_STATUSES = {
    "CREATED",
    "DISPATCHED",
    "IN_TRANSIT",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "DELAYED",
    "CANCELLED",
    "DELIVERY_FAILED",
}

INVENTORY_EVENT_TYPES = {
    "STOCKOUT_PREDICTED",
    "RESTOCK_RECOMMENDED",
    "RESTOCK_APPROVED",
    "PURCHASE_ORDER_CREATED",
    "RESTOCK_RECEIVED",
    "STOCK_CONSUMED",
    "STOCK_IN",
}


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def canonical_json(value):
    return json.dumps(
        value,
        sort_keys=True,
        separators=(",", ":"),
        default=str
    )


def calculate_hash(block):
    content = {
        "index": block["index"],
        "timestamp": block["timestamp"],
        "previous_hash": block["previous_hash"],
        "data": block["data"],
    }

    return hashlib.sha256(
        canonical_json(content).encode("utf-8")
    ).hexdigest()


# DATABASE INITIALIZATION

class Database:

    def __init__(self, db_path):
        self.db_path = db_path
        self.initialize()

    def connect(self):
        connection = sqlite3.connect(
            self.db_path,
            timeout=15
        )
        connection.row_factory = sqlite3.Row
        return connection

    def initialize(self):

        self.db_path.parent.mkdir(
            parents=True,
            exist_ok=True
        )

        with self.connect() as conn:

            conn.execute("""
                CREATE TABLE IF NOT EXISTS blocks (
                    block_index INTEGER PRIMARY KEY,
                    timestamp TEXT NOT NULL,
                    previous_hash TEXT NOT NULL,
                    data_json TEXT NOT NULL,
                    block_hash TEXT NOT NULL
                )
            """)

            conn.execute("""
                CREATE TABLE IF NOT EXISTS shipments (
                    shipment_id TEXT PRIMARY KEY,
                    details_json TEXT NOT NULL,
                    current_status TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                )
            """)

            conn.commit()


db = Database(DB_PATH)


# REQUEST MODELS

class ShipmentCreate(BaseModel):

    shipment_id: str = Field(
        min_length=1,
        max_length=64
    )

    product_name: str
    supplier: str
    origin: str
    destination: str
    expected_delivery: str


class StatusUpdate(BaseModel):

    status: str
    updated_by: str = "KiranaMate backend"
    note: Optional[str] = None


class InventoryEventCreate(BaseModel):

    event_type: str

    product_id: str = Field(
        min_length=1,
        max_length=64
    )

    product_name: str

    quantity: Optional[float] = None
    unit: Optional[str] = None
    supplier_id: Optional[str] = None

    recorded_by: str = "KiranaMate backend"

    details: dict[str, Any] = Field(
        default_factory=dict
    )


# BLOCKCHAIN CLASS

class DemoBlockchain:

    def __init__(self):
        self.ensure_genesis_block()

    def get_blocks(self):

        with db.connect() as conn:

            rows = conn.execute("""
                SELECT *
                FROM blocks
                ORDER BY block_index ASC
            """).fetchall()

        return [
            {
                "index": row["block_index"],
                "timestamp": row["timestamp"],
                "previous_hash": row["previous_hash"],
                "data": json.loads(row["data_json"]),
                "hash": row["block_hash"],
            }
            for row in rows
        ]

    def ensure_genesis_block(self):

        with db.connect() as conn:

            row = conn.execute("""
                SELECT block_index
                FROM blocks
                ORDER BY block_index
                LIMIT 1
            """).fetchone()

            if row is None:

                block = {
                    "index": 0,
                    "timestamp": utc_now(),
                    "previous_hash": "0" * 64,
                    "data": {
                        "type": "GENESIS",
                        "message": "KiranaMate demo chain"
                    }
                }

                block_hash = calculate_hash(block)

                conn.execute("""
                    INSERT INTO blocks
                    (
                        block_index,
                        timestamp,
                        previous_hash,
                        data_json,
                        block_hash
                    )
                    VALUES (?, ?, ?, ?, ?)
                """, (
                    block["index"],
                    block["timestamp"],
                    block["previous_hash"],
                    canonical_json(block["data"]),
                    block_hash
                ))

                conn.commit()

    def append_block(self, data):

        with db.connect() as conn:

            conn.execute("BEGIN IMMEDIATE")

            previous = conn.execute("""
                SELECT *
                FROM blocks
                ORDER BY block_index DESC
                LIMIT 1
            """).fetchone()

            if previous is None:
                raise RuntimeError("Genesis block is missing.")

            block = {
                "index": previous["block_index"] + 1,
                "timestamp": utc_now(),
                "previous_hash": previous["block_hash"],
                "data": data
            }

            block_hash = calculate_hash(block)

            conn.execute("""
                INSERT INTO blocks
                (
                    block_index,
                    timestamp,
                    previous_hash,
                    data_json,
                    block_hash
                )
                VALUES (?, ?, ?, ?, ?)
            """, (
                block["index"],
                block["timestamp"],
                block["previous_hash"],
                canonical_json(block["data"]),
                block_hash
            ))

            conn.commit()

        block["hash"] = block_hash

        return block

    # VERIFY BLOCKCHAIN

    def verify(self):

        blocks = self.get_blocks()

        errors = []

        if not blocks:

            return {
                "valid": False,
                "block_count": 0,
                "errors": ["Chain is empty"]
            }

        for position, block in enumerate(blocks):

            if block["index"] != position:

                errors.append(
                    f"Unexpected block index at position {position}"
                )

            expected_hash = calculate_hash(block)

            if expected_hash != block["hash"]:

                errors.append(
                    f"Hash mismatch at block {block['index']}"
                )

            if position == 0:

                if block["previous_hash"] != "0" * 64:

                    errors.append(
                        "Genesis block has an invalid previous hash"
                    )

            elif block["previous_hash"] != blocks[position - 1]["hash"]:

                errors.append(
                    f"Previous-hash mismatch at block {block['index']}"
                )

        return {
            "valid": len(errors) == 0,
            "block_count": len(blocks),
            "errors": errors
        }

    # CREATE SHIPMENT

    def create_shipment(self, shipment):

        shipment_id = shipment.shipment_id.strip()

        if not shipment_id:

            raise HTTPException(
                status_code=400,
                detail="shipment_id cannot be empty"
            )

        details = shipment.model_dump()

        details["shipment_id"] = shipment_id

        timestamp = utc_now()

        with db.connect() as conn:

            conn.execute("BEGIN IMMEDIATE")

            exists = conn.execute("""
                SELECT shipment_id
                FROM shipments
                WHERE shipment_id = ?
            """, (shipment_id,)).fetchone()

            if exists:

                raise HTTPException(
                    status_code=409,
                    detail="Shipment already exists"
                )

            latest = conn.execute("""
                SELECT *
                FROM blocks
                ORDER BY block_index DESC
                LIMIT 1
            """).fetchone()

            if latest is None:
                raise RuntimeError("Genesis block is missing")

            event = {
                "event_type": "SHIPMENT_CREATED",
                **details,
                "updated_by": "KiranaMate backend",
                "recorded_at": timestamp
            }

            block = {
                "index": latest["block_index"] + 1,
                "timestamp": timestamp,
                "previous_hash": latest["block_hash"],
                "data": event
            }

            block_hash = calculate_hash(block)

            conn.execute("""
                INSERT INTO shipments
                (
                    shipment_id,
                    details_json,
                    current_status,
                    created_at,
                    updated_at
                )
                VALUES (?, ?, ?, ?, ?)
            """, (
                shipment_id,
                canonical_json(details),
                "CREATED",
                timestamp,
                timestamp
            ))

            conn.execute("""
                INSERT INTO blocks
                (
                    block_index,
                    timestamp,
                    previous_hash,
                    data_json,
                    block_hash
                )
                VALUES (?, ?, ?, ?, ?)
            """, (
                block["index"],
                timestamp,
                block["previous_hash"],
                canonical_json(event),
                block_hash
            ))

            conn.commit()

        return {
            "message": "Shipment created and recorded on blockchain",
            "shipment": {
                **details,
                "current_status": "CREATED"
            },
            "block": {
                **block,
                "hash": block_hash
            }
        }

    # UPDATE SHIPMENT STATUS

    def update_shipment_status(self, shipment_id, update):

        status = update.status.strip().upper()

        if status not in SHIPMENT_STATUSES:

            raise HTTPException(
                status_code=400,
                detail=f"Invalid status. Allowed values: {sorted(SHIPMENT_STATUSES)}"
            )

        timestamp = utc_now()

        with db.connect() as conn:

            conn.execute("BEGIN IMMEDIATE")

            row = conn.execute("""
                SELECT *
                FROM shipments
                WHERE shipment_id = ?
            """, (shipment_id,)).fetchone()

            if row is None:

                raise HTTPException(
                    status_code=404,
                    detail="Shipment not found"
                )

            latest = conn.execute("""
                SELECT *
                FROM blocks
                ORDER BY block_index DESC
                LIMIT 1
            """).fetchone()

            event = {
                "event_type": "SHIPMENT_STATUS_UPDATED",
                "shipment_id": shipment_id,
                "previous_status": row["current_status"],
                "status": status,
                "updated_by": update.updated_by,
                "note": update.note,
                "recorded_at": timestamp
            }

            block = {
                "index": latest["block_index"] + 1,
                "timestamp": timestamp,
                "previous_hash": latest["block_hash"],
                "data": event
            }

            block_hash = calculate_hash(block)

            conn.execute("""
                UPDATE shipments
                SET current_status = ?, updated_at = ?
                WHERE shipment_id = ?
            """, (
                status,
                timestamp,
                shipment_id
            ))

            conn.execute("""
                INSERT INTO blocks
                (
                    block_index,
                    timestamp,
                    previous_hash,
                    data_json,
                    block_hash
                )
                VALUES (?, ?, ?, ?, ?)
            """, (
                block["index"],
                timestamp,
                block["previous_hash"],
                canonical_json(event),
                block_hash
            ))

            conn.commit()

        return {
            "message": "Shipment status updated and recorded",
            "shipment_id": shipment_id,
            "previous_status": row["current_status"],
            "current_status": status,
            "block": {
                **block,
                "hash": block_hash
            }
        }

    # INVENTORY EVENT RECORDING

    def record_inventory_event(self, payload):

        event_type = payload.event_type.strip().upper()

        if event_type not in INVENTORY_EVENT_TYPES:

            raise HTTPException(
                status_code=400,
                detail=f"Invalid event_type. Allowed values: {sorted(INVENTORY_EVENT_TYPES)}"
            )

        event = {
            "event_type": event_type,
            "product_id": payload.product_id.strip(),
            "product_name": payload.product_name,
            "quantity": payload.quantity,
            "unit": payload.unit,
            "supplier_id": payload.supplier_id,
            "recorded_by": payload.recorded_by,
            "details": payload.details,
            "recorded_at": utc_now()
        }

        block = self.append_block(event)

        return {
            "message": "Inventory event recorded on blockchain",
            "event": event,
            "block": block
        }


# INITIALIZE BLOCKCHAIN

chain = DemoBlockchain()


# GENERAL ENDPOINTS

@app.get("/")
def root():

    return {
        "project": "KiranaMate Demo Blockchain",
        "version": "3.0.0",
        "status": "running",
        "features": [
            "shipment audit trail",
            "inventory audit trail",
            "blockchain verification"
        ],
        "note": "AI predictions are handled by the main backend."
    }


@app.get("/health")
def health():

    return {
        "status": "healthy",
        "database": DB_PATH.name
    }


# ==========================================
# CP1 - SHIPMENT TRACKING
# ==========================================

@app.post("/shipments", status_code=201)
def create_shipment(payload: ShipmentCreate):

    return chain.create_shipment(payload)


@app.get("/shipments")
def get_shipments():

    with db.connect() as conn:

        rows = conn.execute("""
            SELECT *
            FROM shipments
            ORDER BY created_at DESC
        """).fetchall()

    return {
        "count": len(rows),
        "shipments": [
            {
                **json.loads(row["details_json"]),
                "current_status": row["current_status"],
                "created_at": row["created_at"],
                "updated_at": row["updated_at"]
            }
            for row in rows
        ]
    }


@app.get("/shipments/{shipment_id}")
def get_shipment(shipment_id: str):

    with db.connect() as conn:

        row = conn.execute("""
            SELECT *
            FROM shipments
            WHERE shipment_id = ?
        """, (shipment_id,)).fetchone()

    if row is None:

        raise HTTPException(
            status_code=404,
            detail="Shipment not found"
        )

    return {
        **json.loads(row["details_json"]),
        "current_status": row["current_status"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"]
    }


@app.post("/shipments/{shipment_id}/status")
def update_shipment_status(
    shipment_id: str,
    payload: StatusUpdate
):

    return chain.update_shipment_status(
        shipment_id,
        payload
    )


@app.get("/shipments/{shipment_id}/history")
def shipment_history(shipment_id: str):

    with db.connect() as conn:

        exists = conn.execute("""
            SELECT shipment_id
            FROM shipments
            WHERE shipment_id = ?
        """, (shipment_id,)).fetchone()

    if exists is None:

        raise HTTPException(
            status_code=404,
            detail="Shipment not found"
        )

    matching = [
        block
        for block in chain.get_blocks()
        if block["data"].get("shipment_id") == shipment_id
    ]

    return {
        "shipment_id": shipment_id,
        "event_count": len(matching),
        "events": matching
    }


# ==========================================
# CP2 - INVENTORY AUDIT TRAIL
# ==========================================

@app.post("/inventory/events", status_code=201)
def record_inventory_event(payload: InventoryEventCreate):

    return chain.record_inventory_event(payload)


@app.get("/inventory/{product_id}/history")
def inventory_history(product_id: str):

    matching = [
        block
        for block in chain.get_blocks()
        if (
            block["data"].get("product_id") == product_id
            and block["data"].get("event_type") in INVENTORY_EVENT_TYPES
        )
    ]

    return {
        "product_id": product_id,
        "event_count": len(matching),
        "events": matching
    }


# ==========================================
# BLOCKCHAIN ENDPOINTS
# ==========================================

@app.get("/blockchain/blocks")
def get_blocks():

    blocks = chain.get_blocks()

    return {
        "block_count": len(blocks),
        "blocks": blocks
    }


@app.get("/blockchain/verify")
def verify_blockchain():

    return chain.verify()