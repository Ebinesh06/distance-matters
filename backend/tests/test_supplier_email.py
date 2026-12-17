"""Tests for the supplier email-draft contract."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

from pydantic import ValidationError

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from routes.suppliers import create_email_draft  # noqa: E402
from schemas import SupplierEmailDraftRequest  # noqa: E402


class SupplierEmailDraftTestCase(unittest.TestCase):
    def test_draft_is_editable_and_does_not_send(self) -> None:
        payload = SupplierEmailDraftRequest(
            supplier_id="SUP001",
            supplier_name="Verified Supplier",
            to_email="buyer@example.com",
            product_id="DM-A4-75",
            product_name="A4 Paper",
            alert_type="STOCKOUT",
            current_stock=0,
            incoming_stock=10,
            minimum_stock_level=50,
            unit="reams",
            recommended_reorder_quantity=100,
        )

        draft = create_email_draft(payload)

        self.assertEqual(draft.to, "buyer@example.com")
        self.assertIn("Urgent stock-out", draft.subject)
        self.assertIn("Current on-hand stock: 0.0 reams", draft.body)
        self.assertIn("mailto:", draft.mailto_url)

    def test_invalid_email_is_rejected(self) -> None:
        with self.assertRaises(ValidationError):
            SupplierEmailDraftRequest(
                supplier_name="Verified Supplier",
                to_email="not-an-email",
                product_id="DM-A4-75",
                product_name="A4 Paper",
                alert_type="LOW_STOCK",
                current_stock=10,
                minimum_stock_level=50,
                recommended_reorder_quantity=50,
            )


if __name__ == "__main__":
    unittest.main(verbosity=2)
