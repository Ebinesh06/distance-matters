"""Automated API and WebSocket tests for KiranaMate Smart Shipment Tracker backend."""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

# Ensure backend root is importable
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Use an isolated temporary SQLite database for tests before importing app modules
_TEMP_DB_FILE = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_TEMP_DB_FILE.close()
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_TEMP_DB_FILE.name).as_posix()}"
os.environ["BLOCKCHAIN_ENABLED"] = "false"
os.environ["ML_ENABLED"] = "false"

from fastapi.testclient import TestClient  # noqa: E402

from sqlalchemy import text  # noqa: E402
from sqlalchemy.exc import IntegrityError  # noqa: E402

from database import engine  # noqa: E402
from main import app  # noqa: E402
from models import STATUS_TO_ENUM  # noqa: E402
import models as _all_models  # noqa: E402,F401


class KiranaMateAPITestCase(unittest.TestCase):
    """End-to-end tests covering all REST endpoints, WebSockets, validation, and adapters."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.client_cm = TestClient(app)
        cls.client = cls.client_cm.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client_cm.__exit__(None, None, None)
        engine.dispose()
        try:
            os.unlink(_TEMP_DB_FILE.name)
        except OSError:
            pass

    def test_01_health_endpoint(self) -> None:
        resp = self.client.get("/health")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["database"], "connected")
        self.assertEqual(body["adapters"]["blockchain"]["status"], "unavailable")
        self.assertEqual(body["adapters"]["ml"]["status"], "unavailable")

    def test_02_seeded_20_shipments_and_km_1024(self) -> None:
        resp = self.client.get("/api/shipments")
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertEqual(data["total"], 20)
        self.assertEqual(len(data["items"]), 20)

        km1024_resp = self.client.get("/api/shipments/KM-1024")
        self.assertEqual(km1024_resp.status_code, 200)
        km1024 = km1024_resp.json()
        self.assertEqual(km1024["shipment_id"], "KM-1024")
        self.assertEqual(km1024["status"], "IN_TRANSIT")
        self.assertEqual(km1024["status_code"], STATUS_TO_ENUM["IN_TRANSIT"])

    def test_03_filter_and_search_shipments(self) -> None:
        resp = self.client.get("/api/shipments", params={"search": "KM-1024"})
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json()["total"], 1)

        delayed_resp = self.client.get("/api/shipments", params={"status": "DELAYED"})
        self.assertEqual(delayed_resp.status_code, 200)
        self.assertGreaterEqual(delayed_resp.json()["total"], 1)
        for item in delayed_resp.json()["items"]:
            self.assertEqual(item["status"], "DELAYED")
            self.assertEqual(item["status_code"], 5)

    def test_04_create_shipment_and_duplicate_conflict(self) -> None:
        payload = {
            "shipment_id": "KM-2001",
            "product_name": "A4 Copier Paper 80 GSM",
            "supplier": "JK Paper Mills",
            "origin": "Songadh, Gujarat",
            "destination": "Vadodara Hub, Gujarat",
            "quantity": 350,
            "dispatch_date": "2026-12-17T08:00:00Z",
            "expected_delivery": "2026-12-19T18:00:00Z",
            "status": "CREATED",
            "location": "Songadh Dispatch Dock",
            "remarks": "Unit test shipment creation",
        }
        create_resp = self.client.post("/api/shipments", json=payload)
        self.assertEqual(create_resp.status_code, 201)
        created = create_resp.json()
        self.assertEqual(created["shipment_id"], "KM-2001")
        self.assertEqual(created["status"], "CREATED")
        self.assertEqual(created["status_code"], 0)

        dup_resp = self.client.post("/api/shipments", json=payload)
        self.assertEqual(dup_resp.status_code, 409)

    def test_05_validation_errors(self) -> None:
        invalid_payload = {
            "shipment_id": "KM-BAD",
            "product_name": "Paper",
            "supplier": "Supplier",
            "origin": "City A",
            "destination": "City B",
            "quantity": -10,
            "dispatch_date": "2026-12-20T08:00:00Z",
            "expected_delivery": "2026-12-18T08:00:00Z",
        }
        resp = self.client.post("/api/shipments", json=invalid_payload)
        self.assertEqual(resp.status_code, 422)
        self.assertEqual(resp.json()["error"], "validation_error")

        not_found = self.client.get("/api/shipments/KM-99999")
        self.assertEqual(not_found.status_code, 404)

    def test_06_status_update_history_and_websocket_broadcast(self) -> None:
        with self.client.websocket_connect("/ws/shipments") as ws:
            hello = ws.receive_json()
            self.assertEqual(hello["event"], "connected")

            ws.send_text("ping")
            pong = ws.receive_json()
            self.assertEqual(pong["event"], "pong")

            patch_resp = self.client.patch(
                "/api/shipments/KM-1024/status",
                json={
                    "status": "OUT_FOR_DELIVERY",
                    "location": "Hyderabad Uppal Hub",
                    "remarks": "Dispatched on last-mile van",
                    "updated_by": "test-runner",
                },
            )
            self.assertEqual(patch_resp.status_code, 200)
            updated = patch_resp.json()
            self.assertEqual(updated["status"], "OUT_FOR_DELIVERY")
            self.assertEqual(updated["status_code"], 3)

            broadcast = ws.receive_json()
            self.assertEqual(broadcast["event"], "shipment_status_updated")
            self.assertEqual(broadcast["data"]["shipment"]["shipment_id"], "KM-1024")
            self.assertEqual(broadcast["data"]["shipment"]["status_code"], 3)
            self.assertEqual(broadcast["data"]["history"]["location"], "Hyderabad Uppal Hub")

        history_resp = self.client.get("/api/shipments/KM-1024/history")
        self.assertEqual(history_resp.status_code, 200)
        history = history_resp.json()
        self.assertGreaterEqual(len(history), 4)
        self.assertEqual(history[-1]["status"], "OUT_FOR_DELIVERY")
        self.assertEqual(history[-1]["status_code"], 3)

    def test_07_dashboard_stats(self) -> None:
        resp = self.client.get("/api/dashboard/stats")
        self.assertEqual(resp.status_code, 200)
        stats = resp.json()
        self.assertGreaterEqual(stats["total_shipments"], 21)
        self.assertEqual(stats["status_enum_mapping"], STATUS_TO_ENUM)
        self.assertIn("IN_TRANSIT", stats["status_breakdown"])
        self.assertGreater(len(stats["recent_updates"]), 0)

    def test_08_blockchain_and_ml_adapters_explicit_unavailable(self) -> None:
        bc_resp = self.client.get("/api/shipments/KM-1024/verification")
        self.assertEqual(bc_resp.status_code, 200)
        bc = bc_resp.json()
        self.assertFalse(bc["available"])
        self.assertEqual(bc["status"], "unavailable")
        self.assertIsNone(bc["tx_hash"])
        self.assertIsNone(bc["blockchain_status"])

        ml_resp = self.client.get("/api/shipments/KM-1024/prediction")
        self.assertEqual(ml_resp.status_code, 200)
        ml = ml_resp.json()
        self.assertFalse(ml["available"])
        self.assertEqual(ml["status"], "unavailable")
        self.assertIsNone(ml["delay_probability"])
        self.assertIsNone(ml["predicted_delivery"])

    def test_09_cors_headers_present_for_react_origin(self) -> None:
        resp = self.client.options(
            "/api/shipments",
            headers={
                "Origin": "http://localhost:5173",
                "Access-Control-Request-Method": "GET",
            },
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.headers.get("access-control-allow-origin"), "http://localhost:5173")

    def test_10_inventory_create_and_stock_safety(self) -> None:
        created = self.client.post('/api/inventory', json={'product_id':'TEST-P1','product_name':'Test Rice','sku':'TEST-SKU1','current_stock':10,'unit':'kg','warehouse':'Test','minimum_stock_level':5,'safety_stock':2,'supplier_lead_time':4,'incoming_stock':5})
        self.assertEqual(created.status_code, 201, created.text)
        iid = created.json()['id']
        self.assertEqual(self.client.get(f'/api/inventory/{iid}').status_code, 200)
        self.assertEqual(self.client.patch(f'/api/inventory/{iid}/stock', json={'movement_type':'CONSUMPTION','quantity':3}).status_code, 200)
        self.assertEqual(self.client.patch(f'/api/inventory/{iid}/stock', json={'movement_type':'CONSUMPTION','quantity':99}).status_code, 422)
        self.assertEqual(self.client.get(f'/api/inventory/{iid}/history').json()[0]['movement_type'], 'CONSUMPTION')

    def test_11_inventory_delivery_idempotency_and_ws(self) -> None:
        created = self.client.post('/api/inventory', json={'product_id':'TEST-P2','product_name':'Test Flour','sku':'TEST-SKU2','current_stock':1,'unit':'kg','warehouse':'Test','minimum_stock_level':3})
        iid = created.json()['id']
        self.assertEqual(self.client.post(f'/api/inventory/{iid}/shipment-mapping', json={'shipment_id':'KM-1024','quantity':7}).status_code, 201)
        with self.client.websocket_connect('/ws/shipments') as ws:
            ws.receive_json()
            self.assertEqual(self.client.patch('/api/shipments/KM-1024/status', json={'status':'DELIVERED'}).status_code, 200)
            self.assertEqual(ws.receive_json()['event'], 'shipment_status_updated')
            self.assertEqual(ws.receive_json()['event'], 'inventory_updated')
        stock = self.client.get(f'/api/inventory/{iid}').json()['current_stock']
        self.client.patch('/api/shipments/KM-1024/status', json={'status':'DELIVERED'})
        self.assertEqual(self.client.get(f'/api/inventory/{iid}').json()['current_stock'], stock)

    def test_12_inventory_analytics_and_prediction_unavailable(self) -> None:
        self.assertEqual(self.client.get('/api/inventory/analytics').status_code, 200)
        self.assertEqual(self.client.get('/api/inventory/shortages').status_code, 200)
        self.client.post('/api/inventory', json={'product_id':'TEST-P2','product_name':'Test Flour','sku':'TEST-SKU3','current_stock':1,'unit':'kg','warehouse':'Test','minimum_stock_level':2})
        response = self.client.post('/ai/predict-shortage', json={'product_id':'TEST-P2','historical_consumption':[1,2,3]})
        self.assertEqual(response.status_code, 503)

    def test_13_sqlite_foreign_key_enforcement(self) -> None:
        with engine.connect() as connection:
            self.assertEqual(
                connection.execute(text("PRAGMA foreign_keys")).scalar_one(),
                1,
            )

        with engine.connect() as connection:
            transaction = connection.begin()
            try:
                connection.execute(
                    text(
                        """
                        INSERT INTO shipment_history (
                            shipment_id, status, status_code, location, remarks,
                            updated_by, timestamp
                        )
                        VALUES (
                            :shipment_id, :status, :status_code, :location, :remarks,
                            :updated_by, :timestamp
                        )
                        """
                    ),
                    {
                        "shipment_id": "KM-1024",
                        "status": "IN_TRANSIT",
                        "status_code": 2,
                        "location": "Foreign-key test",
                        "remarks": "Valid reference",
                        "updated_by": "test-runner",
                        "timestamp": "2026-12-17T15:00:00Z",
                    },
                )
            finally:
                transaction.rollback()

        with engine.connect() as connection:
            transaction = connection.begin()
            try:
                with self.assertRaises(IntegrityError):
                    connection.execute(
                        text(
                            """
                            INSERT INTO shipment_history (
                                shipment_id, status, status_code, location, remarks,
                                updated_by, timestamp
                            )
                            VALUES (
                                :shipment_id, :status, :status_code, :location,
                                :remarks, :updated_by, :timestamp
                            )
                            """
                        ),
                        {
                            "shipment_id": "KM-MISSING",
                            "status": "IN_TRANSIT",
                            "status_code": 2,
                            "location": "Foreign-key test",
                            "remarks": "Invalid reference",
                            "updated_by": "test-runner",
                            "timestamp": "2026-12-17T15:00:00Z",
                        },
                    )
            finally:
                transaction.rollback()

if __name__ == "__main__":
    unittest.main(verbosity=2)


