"""Demo paper-supply inventory & consumption history seeding (runs only when empty)."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from models import InventoryItem, StockMovement

DEMO_INVENTORY_SEED: list[dict] = [
    {
        "product_id": "DM-A4-75",
        "product_name": "A4 Copier Paper 75 GSM (Demo)",
        "sku": "DM-COPY-A4-75",
        "current_stock": 620.0,
        "unit": "reams",
        "warehouse": "Bengaluru Central Hub",
        "minimum_stock_level": 150.0,
        "safety_stock": 80.0,
        "supplier_id": "SUP001",
        "supplier_lead_time": 3,
        "incoming_stock": 200.0,
        "consumption_history": [18.0, 22.0, 19.0, 24.0, 21.0, 20.0, 23.0],
    },
    {
        "product_id": "DM-POS-80",
        "product_name": "Thermal POS Billing Rolls 80mm (Demo)",
        "sku": "DM-POS-80X50",
        "current_stock": 95.0,
        "unit": "rolls",
        "warehouse": "Mumbai Central Depot",
        "minimum_stock_level": 120.0,
        "safety_stock": 60.0,
        "supplier_id": "SUP002",
        "supplier_lead_time": 4,
        "incoming_stock": 100.0,
        "consumption_history": [28.0, 32.0, 30.0, 35.0, 31.0, 34.0, 33.0],
    },
    {
        "product_id": "DM-KRF-120",
        "product_name": "Unbleached Kraft Wrapping Rolls 120 GSM (Demo)",
        "sku": "DM-KRAFT-120",
        "current_stock": 45.0,
        "unit": "rolls",
        "warehouse": "Bengaluru Whitefield Depot",
        "minimum_stock_level": 60.0,
        "safety_stock": 30.0,
        "supplier_id": "SUP003",
        "supplier_lead_time": 5,
        "incoming_stock": 0.0,
        "consumption_history": [12.0, 14.0, 11.0, 15.0, 13.0, 16.0, 14.0],
    },
    {
        "product_id": "DM-A4-80",
        "product_name": "Premium A4 Multipurpose Paper 80 GSM (Demo)",
        "sku": "DM-COPY-A4-80",
        "current_stock": 0.0,
        "unit": "reams",
        "warehouse": "Hyderabad Banjara Hub",
        "minimum_stock_level": 100.0,
        "safety_stock": 50.0,
        "supplier_id": "SUP004",
        "supplier_lead_time": 3,
        "incoming_stock": 150.0,
        "consumption_history": [25.0, 29.0, 27.0, 30.0, 28.0, 26.0, 31.0],
    },
    {
        "product_id": "DM-DPX-300",
        "product_name": "White Duplex Paperboard 300 GSM (Demo)",
        "sku": "DM-DUPLEX-300",
        "current_stock": 340.0,
        "unit": "sheets",
        "warehouse": "Ahmedabad Supply Hub",
        "minimum_stock_level": 90.0,
        "safety_stock": 45.0,
        "supplier_id": "SUP005",
        "supplier_lead_time": 4,
        "incoming_stock": 0.0,
        "consumption_history": [10.0, 12.0, 9.0, 11.0, 13.0, 10.0, 12.0],
    },
    {
        "product_id": "DM-TISS-50",
        "product_name": "Recycled Packing Tissue Reams (Demo)",
        "sku": "DM-TISSUE-50",
        "current_stock": 0.0,
        "unit": "packs",
        "warehouse": "New Delhi Okhla Store",
        "minimum_stock_level": 80.0,
        "safety_stock": 40.0,
        "supplier_id": "SUP006",
        "supplier_lead_time": 6,
        "incoming_stock": 0.0,
        "consumption_history": [15.0, 17.0, 16.0, 19.0, 18.0, 20.0, 17.0],
    },
]


def seed_inventory_if_empty(db: Session) -> int:
    """Insert initial demo paper-supply inventory and consumption logs if table is empty."""
    if db.query(InventoryItem).count() > 0:
        return 0

    now = datetime.now(timezone.utc)
    inserted = 0

    for entry in DEMO_INVENTORY_SEED:
        history = entry["consumption_history"]
        item_fields = {k: v for k, v in entry.items() if k != "consumption_history"}
        item = InventoryItem(**item_fields, updated_at=now)
        db.add(item)
        db.flush()

        for offset, qty in enumerate(history):
            days_ago = len(history) - offset
            movement = StockMovement(
                inventory_item_id=item.id,
                movement_type="CONSUMPTION",
                quantity=qty,
                reason="Demo historical daily consumption (seeded)",
                timestamp=now - timedelta(days=days_ago),
            )
            db.add(movement)

        inserted += 1

    db.commit()
    return inserted
