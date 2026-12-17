"""Tests for the statistical inventory predictor, demo seeding, and WS serialization."""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from services.inventory_predictor import statistical_inventory_shortage_predictor  # noqa: E402


class InventoryPredictorUnitTestCase(unittest.TestCase):
    def test_healthy_stock_low_risk(self) -> None:
        res = statistical_inventory_shortage_predictor(
            {
                "product_id": "DM-A4-75",
                "current_stock": 1000.0,
                "historical_consumption": [10.0, 12.0, 11.0, 10.0, 11.0],
                "incoming_stock": 200.0,
                "supplier_lead_time": 3,
                "safety_stock": 50.0,
                "prediction_horizon_days": 30,
            }
        )
        self.assertEqual(res["product_id"], "DM-A4-75")
        self.assertGreater(res["predicted_daily_demand"], 9.0)
        self.assertLess(res["shortage_probability"], 0.35)
        self.assertEqual(res["risk_level"], "LOW")
        self.assertEqual(res["recommended_reorder_quantity"], 0.0)
        self.assertGreater(res["days_until_stockout"], 30.0)

    def test_low_stock_high_risk_and_reorder(self) -> None:
        res = statistical_inventory_shortage_predictor(
            {
                "product_id": "DM-KRF-120",
                "current_stock": 20.0,
                "historical_consumption": [12.0, 14.0, 13.0, 15.0, 14.0, 16.0],
                "incoming_stock": 0.0,
                "supplier_lead_time": 5,
                "safety_stock": 30.0,
                "prediction_horizon_days": 30,
            }
        )
        self.assertIn(res["risk_level"], {"HIGH", "CRITICAL"})
        self.assertGreater(res["shortage_probability"], 0.65)
        self.assertGreater(res["recommended_reorder_quantity"], 300.0)
        self.assertLess(res["days_until_stockout"], 3.0)

    def test_out_of_stock_critical(self) -> None:
        res = statistical_inventory_shortage_predictor(
            {
                "product_id": "DM-TISS-50",
                "current_stock": 0.0,
                "historical_consumption": [15.0, 17.0, 16.0, 18.0],
                "incoming_stock": 0.0,
                "supplier_lead_time": 6,
                "safety_stock": 40.0,
                "prediction_horizon_days": 30,
            }
        )
        self.assertEqual(res["risk_level"], "CRITICAL")
        self.assertEqual(res["shortage_probability"], 1.0)
        self.assertEqual(res["days_until_stockout"], 0.0)
        self.assertGreater(res["recommended_reorder_quantity"], 0.0)

    def test_empty_consumption_raises(self) -> None:
        with self.assertRaises(ValueError):
            statistical_inventory_shortage_predictor(
                {
                    "product_id": "EMPTY-1",
                    "current_stock": 100.0,
                    "historical_consumption": [],
                    "incoming_stock": 0.0,
                    "supplier_lead_time": 3,
                    "safety_stock": 20.0,
                    "prediction_horizon_days": 30,
                }
            )


class InventoryAPIIntegrationWithPredictorTestCase(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls._tmp = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        cls._tmp.close()
        os.environ["DATABASE_URL"] = f"sqlite:///{Path(cls._tmp.name).as_posix()}"
        os.environ["ML_ENABLED"] = "true"
        os.environ["INVENTORY_FORECAST_ENABLED"] = "true"

        from fastapi.testclient import TestClient  # noqa: E402
        import config  # noqa: E402
        config.ML_ENABLED = True
        config.INVENTORY_FORECAST_ENABLED = True
        from services.ml_service import register_inventory_predictor  # noqa: E402
        from main import app  # noqa: E402
        from database import engine  # noqa: E402

        cls.engine = engine
        cls.register_inventory_predictor = register_inventory_predictor
        cls.cm = TestClient(app)
        cls.client = cls.cm.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.register_inventory_predictor(None)
        cls.cm.__exit__(None, None, None)
        cls.engine.dispose()
        try:
            os.unlink(cls._tmp.name)
        except OSError:
            pass

    def test_ws_inventory_create_and_predict_shortage_from_db_history(self) -> None:
        with self.client.websocket_connect("/ws/shipments") as ws:
            hello = ws.receive_json()
            self.assertEqual(hello["event"], "connected")

            create_resp = self.client.post(
                "/api/inventory",
                json={
                    "product_id": "PRED-P1",
                    "product_name": "Predictor Test Paper",
                    "sku": "PRED-SKU-1",
                    "current_stock": 35,
                    "unit": "reams",
                    "warehouse": "Test Hub",
                    "minimum_stock_level": 50,
                    "safety_stock": 25,
                    "supplier_id": "SUP001",
                    "supplier_lead_time": 4,
                    "incoming_stock": 10,
                },
            )
            self.assertEqual(create_resp.status_code, 201, create_resp.text)
            ws_msg = ws.receive_json()
            self.assertEqual(ws_msg["event"], "inventory_updated")
            self.assertEqual(ws_msg["data"]["item"]["product_id"], "PRED-P1")
            alert_msg = ws.receive_json()
            self.assertEqual(alert_msg["event"], "inventory_alert")
            self.assertEqual(alert_msg["data"]["alert_type"], "LOW_STOCK")

            iid = create_resp.json()["id"]
            for qty in (10, 12, 11):
                # Ensure stock remains sufficient; use incoming first or consume small amounts
                pass
            self.assertEqual(
                self.client.patch(
                    f"/api/inventory/{iid}/stock",
                    json={"movement_type": "CONSUMPTION", "quantity": 10, "reason": "Day 1"},
                ).status_code,
                200,
            )
            movement_msg = ws.receive_json()
            self.assertEqual(movement_msg["event"], "inventory_updated")
            alert_msg = ws.receive_json()
            self.assertEqual(alert_msg["event"], "inventory_alert")
            self.assertEqual(
                self.client.patch(
                    f"/api/inventory/{iid}/stock",
                    json={"movement_type": "CONSUMPTION", "quantity": 12, "reason": "Day 2"},
                ).status_code,
                200,
            )
            movement_msg = ws.receive_json()
            self.assertEqual(movement_msg["event"], "inventory_updated")
            alert_msg = ws.receive_json()
            self.assertEqual(alert_msg["event"], "inventory_alert")

            pred_resp = self.client.post(
                "/ai/predict-shortage",
                json={"product_id": "PRED-P1", "prediction_horizon_days": 30},
            )
            self.assertEqual(pred_resp.status_code, 200, pred_resp.text)
            pred = pred_resp.json()
            self.assertEqual(pred["product_id"], "PRED-P1")
            self.assertGreater(pred["predicted_daily_demand"], 0)
            self.assertEqual(pred["historical_consumption_used"], [10.0, 12.0])

            ws_pred = ws.receive_json()
            self.assertEqual(ws_pred["event"], "restock_recommendation")
            self.assertEqual(ws_pred["data"]["product_id"], "PRED-P1")

            recs = self.client.get("/ai/restock-recommendations")
            self.assertEqual(recs.status_code, 200)
            self.assertGreaterEqual(recs.json()["count"], 1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
