"""Tests for the main backend's separate audit-chain HTTP integration."""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

import httpx

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

_TEMP_DB_FILE = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
_TEMP_DB_FILE.close()
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_TEMP_DB_FILE.name).as_posix()}"
os.environ["BLOCKCHAIN_API_URL"] = "http://chain.test"
os.environ["BLOCKCHAIN_API_TIMEOUT_SECONDS"] = "1"
os.environ["ML_ENABLED"] = "false"

from fastapi.testclient import TestClient  # noqa: E402

import config  # noqa: E402
from database import SessionLocal, engine  # noqa: E402
from main import app  # noqa: E402
from models import Shipment  # noqa: E402
from services import blockchain_app_service  # noqa: E402


class BlockchainIntegrationTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        config.BLOCKCHAIN_APP_ENABLED = True
        cls.client_cm = TestClient(app)
        cls.client = cls.client_cm.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client_cm.__exit__(None, None, None)
        config.BLOCKCHAIN_APP_ENABLED = False
        engine.dispose()
        try:
            os.unlink(_TEMP_DB_FILE.name)
        except OSError:
            pass

    def setUp(self) -> None:
        self.original_client = blockchain_app_service.blockchain_app_client

    def tearDown(self) -> None:
        blockchain_app_service.blockchain_app_client = self.original_client

    def test_sync_event_succeeds_and_is_persisted(self) -> None:
        def handler(request: httpx.Request) -> httpx.Response:
            self.assertEqual(request.url.path, "/shipments")
            return httpx.Response(
                201,
                json={
                    "message": "Shipment created",
                    "block": {"index": 1, "hash": "abc123"},
                },
            )

        blockchain_app_service.blockchain_app_client = (
            blockchain_app_service.BlockchainAppClient(
                base_url="http://chain.test",
                timeout=1,
                transport=httpx.MockTransport(handler),
            )
        )

        with SessionLocal() as db:
            shipment = (
                db.query(Shipment)
                .filter(Shipment.shipment_id == "KM-1024")
                .first()
            )
            self.assertIsNotNone(shipment)
            event = blockchain_app_service.sync_shipment_created(db, shipment)

            self.assertEqual(event.status, "SENT")
            self.assertEqual(event.attempts, 1)
            self.assertIn("abc123", event.response_json or "")

    def test_failed_sync_can_be_retried(self) -> None:
        attempts = {"count": 0}

        def handler(request: httpx.Request) -> httpx.Response:
            attempts["count"] += 1
            if attempts["count"] == 1:
                raise httpx.ConnectError("chain unavailable", request=request)
            return httpx.Response(
                201,
                json={
                    "message": "Shipment created",
                    "block": {"index": 2, "hash": "def456"},
                },
            )

        blockchain_app_service.blockchain_app_client = (
            blockchain_app_service.BlockchainAppClient(
                base_url="http://chain.test",
                timeout=1,
                transport=httpx.MockTransport(handler),
            )
        )

        with SessionLocal() as db:
            shipment = (
                db.query(Shipment)
                .filter(Shipment.shipment_id == "KM-1024")
                .first()
            )
            self.assertIsNotNone(shipment)
            failed = blockchain_app_service.sync_shipment_created(db, shipment)
            self.assertEqual(failed.status, "FAILED")
            self.assertEqual(failed.attempts, 1)

            retried = blockchain_app_service.retry_blockchain_event(db, failed.id)
            self.assertEqual(retried.status, "SENT")
            self.assertEqual(retried.attempts, 2)
            self.assertIn("def456", retried.response_json or "")

    def test_proxy_routes_return_chain_data(self) -> None:
        def handler(request: httpx.Request) -> httpx.Response:
            if request.url.path == "/blockchain/blocks":
                return httpx.Response(
                    200,
                    json={
                        "block_count": 1,
                        "blocks": [{"index": 0, "hash": "genesis"}],
                    },
                )
            if request.url.path == "/blockchain/verify":
                return httpx.Response(
                    200,
                    json={"valid": True, "block_count": 1, "errors": []},
                )
            return httpx.Response(404, json={"detail": "Not found"})

        blockchain_app_service.blockchain_app_client = (
            blockchain_app_service.BlockchainAppClient(
                base_url="http://chain.test",
                timeout=1,
                transport=httpx.MockTransport(handler),
            )
        )

        blocks = self.client.get("/api/blockchain/blocks")
        self.assertEqual(blocks.status_code, 200)
        self.assertEqual(blocks.json()["blocks"][0]["hash"], "genesis")

        verify = self.client.get("/api/blockchain/verify")
        self.assertEqual(verify.status_code, 200)
        self.assertTrue(verify.json()["valid"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
