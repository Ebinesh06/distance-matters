
from datetime import datetime, timezone
from hashlib import sha256
import json
import sqlite3
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "kiranamate.db"

app = FastAPI(
    title="KiranaMate Demo Blockchain API",
    description="Persistent blockchain audit trail for shipment tracking.",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

STATUSES = {
    "CREATED",
    "DISPATCHED",
    "IN_TRANSIT",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "DELAYED",
    "CANCELLED",
    "DELIVERY_FAILED",
}


# --------------------------------------------------
# DATABASE
# --------------------------------------------------

def get_connection():
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def initialize_database():
    with get_connection() as conn:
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
                details_json TEXT NOT NULL
            )
        """)


# --------------------------------------------------
# BLOCKCHAIN UTILITIES
# --------------------------------------------------

def canonical(data: dict) -> str:
    return json.dumps(
        data,
        sort_keys=True,
        separators=(",", ":"),
        ensure_ascii=False
    )


def make_hash(data: dict) -> str:
    return sha256(canonical(data).encode("utf-8")).hexdigest()


# --------------------------------------------------
# PYDANTIC MODELS
# --------------------------------------------------

class ShipmentCreate(BaseModel):
    shipment_id: str = Field(min_length=1, max_length=64)
    product_name: str
    supplier: str
    origin: str
    destination: str
    expected_delivery: Optional[str] = None


class StatusUpdate(BaseModel):
    status: str
    updated_by: str = "KiranaMate operator"
    note: Optional[str] = None


# --------------------------------------------------
# DEMO BLOCKCHAIN
# --------------------------------------------------

class DemoBlockchain:

    def __init__(self):
        self.blocks = []
        self.shipments = {}
        self.load_chain()

    def load_chain(self):
        """Restore saved blocks and shipments after restart."""

        with get_connection() as conn:

            rows = conn.execute(
                "SELECT * FROM blocks ORDER BY block_index"
            ).fetchall()

            for row in rows:
                self.blocks.append({
                    "index": row["block_index"],
                    "timestamp": row["timestamp"],
                    "previous_hash": row["previous_hash"],
                    "data": json.loads(row["data_json"]),
                    "hash": row["block_hash"],
                })

            shipment_rows = conn.execute(
                "SELECT * FROM shipments"
            ).fetchall()

            for row in shipment_rows:
                self.shipments[row["shipment_id"]] = json.loads(
                    row["details_json"]
                )

        if not self.blocks:
            self._append_block({
                "event": "GENESIS",
                "message": "KiranaMate persistent demo chain initialized",
            })

    def _append_block(self, payload: dict):

        previous_hash = (
            self.blocks[-1]["hash"]
            if self.blocks
            else "0" * 64
        )

        block = {
            "index": len(self.blocks),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "previous_hash": previous_hash,
            "data": payload,
        }

        block["hash"] = make_hash(block)

        # Save block before adding it to in-memory chain.
        with get_connection() as conn:
            conn.execute("""
                INSERT INTO blocks (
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
                canonical(payload),
                block["hash"],
            ))

        self.blocks.append(block)

        return block

    def save_shipment(self, shipment):
        with get_connection() as conn:
            conn.execute("""
                INSERT OR REPLACE INTO shipments
                (shipment_id, details_json)
                VALUES (?, ?)
            """, (
                shipment["shipment_id"],
                canonical(shipment),
            ))

    def create_shipment(self, shipment: ShipmentCreate):

        sid = shipment.shipment_id.strip()

        if sid in self.shipments:
            raise ValueError("Shipment ID already exists")

        record = shipment.model_dump()
        record["shipment_id"] = sid
        record["current_status"] = "CREATED"

        self.shipments[sid] = record
        self.save_shipment(record)

        block = self._append_block({
            "event": "SHIPMENT_CREATED",
            "shipment_id": sid,
            "details": record,
            "updated_by": "KiranaMate system",
        })

        return record, block

    def update_status(self, sid: str, update: StatusUpdate):

        if sid not in self.shipments:
            raise KeyError("Shipment not found")

        status = update.status.strip().upper()

        if status not in STATUSES:
            raise ValueError(
                f"Invalid status. Choose from: {', '.join(sorted(STATUSES))}"
            )

        shipment = self.shipments[sid]
        previous = shipment["current_status"]

        if previous in {"DELIVERED", "CANCELLED"}:
            raise ValueError("Shipment is already closed")

        shipment["current_status"] = status

        self.save_shipment(shipment)

        block = self._append_block({
            "event": "SHIPMENT_STATUS_UPDATED",
            "shipment_id": sid,
            "previous_status": previous,
            "new_status": status,
            "updated_by": update.updated_by,
            "note": update.note,
        })

        return shipment, block

    def verify(self):

        issues = []

        for i, block in enumerate(self.blocks):

            expected_previous = (
                self.blocks[i - 1]["hash"]
                if i > 0
                else "0" * 64
            )

            if block["previous_hash"] != expected_previous:
                issues.append({
                    "block": i,
                    "problem": "previous_hash_mismatch"
                })

            content = {
                key: value
                for key, value in block.items()
                if key != "hash"
            }

            if make_hash(content) != block["hash"]:
                issues.append({
                    "block": i,
                    "problem": "hash_mismatch"
                })

        return {
            "valid": len(issues) == 0,
            "block_count": len(self.blocks),
            "issues": issues,
        }


# --------------------------------------------------
# INITIALIZE APPLICATION
# --------------------------------------------------

initialize_database()
chain = DemoBlockchain()


# --------------------------------------------------
# API ROUTES
# --------------------------------------------------

@app.get("/")
def root():
    return {
        "name": "KiranaMate Demo Blockchain API",
        "status": "running",
        "version": "2.0.0",
        "storage": "SQLite persistent storage",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "chain": "persistent-demo-blockchain",
        "blocks": len(chain.blocks),
        "shipments": len(chain.shipments),
    }


@app.post("/shipments", status_code=201)
def create_shipment(payload: ShipmentCreate):

    try:
        shipment, block = chain.create_shipment(payload)

        return {
            "message": "Shipment registered on persistent demo chain",
            "shipment": shipment,
            "block": block,
        }

    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc))


@app.get("/shipments")
def list_shipments():
    return {
        "shipments": list(chain.shipments.values()),
        "count": len(chain.shipments),
    }


@app.get("/shipments/{shipment_id}")
def get_shipment(shipment_id: str):

    if shipment_id not in chain.shipments:
        raise HTTPException(
            status_code=404,
            detail="Shipment not found"
        )

    return chain.shipments[shipment_id]


@app.post("/shipments/{shipment_id}/status")
def update_shipment(shipment_id: str, payload: StatusUpdate):

    try:
        shipment, block = chain.update_status(shipment_id, payload)

        return {
            "message": "Shipment status recorded on persistent demo chain",
            "shipment": shipment,
            "block": block,
        }

    except KeyError as exc:
        raise HTTPException(
            status_code=404,
            detail=str(exc).strip("'")
        )

    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/shipments/{shipment_id}/history")
def shipment_history(shipment_id: str):

    if shipment_id not in chain.shipments:
        raise HTTPException(
            status_code=404,
            detail="Shipment not found"
        )

    history = [
        block
        for block in chain.blocks
        if block["data"].get("shipment_id") == shipment_id
    ]

    return {
        "shipment_id": shipment_id,
        "event_count": len(history),
        "history": history,
    }


@app.get("/blockchain/blocks")
def get_blocks():
    return {
        "blocks": chain.blocks,
        "count": len(chain.blocks),
    }


@app.get("/blockchain/verify")
def verify_chain():
    return chain.verify()
