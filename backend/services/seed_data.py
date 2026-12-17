"""20 synthetic paper shipment records (including KM-1024) for initial database seeding."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from models import STATUS_TO_ENUM, Shipment, ShipmentHistory, ShipmentStatus


def _dt(days_offset: int, hour: int = 9) -> datetime:
    # Anchor seeded timestamps in the past relative to current UTC time so live updates sort latest.
    anchor = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0) - timedelta(hours=12)
    return anchor + timedelta(days=days_offset, hours=(hour - 12))


SEED_SHIPMENTS: list[dict] = [
    {
        "shipment_id": "KM-1021",
        "product_name": "A4 Copier Paper 75 GSM (500 Sheets/Ream)",
        "supplier": "Bilt Graphic Paper Products",
        "origin": "Ballarpur, Maharashtra",
        "destination": "Pune Kirana Hub, Maharashtra",
        "quantity": 450,
        "dispatch_date": _dt(-4, 8),
        "expected_delivery": _dt(-1, 18),
        "status": ShipmentStatus.DELIVERED.value,
        "history": [
            (ShipmentStatus.CREATED, -5, "Ballarpur Mill", "Order registered for Pune Kirana Hub"),
            (ShipmentStatus.DISPATCHED, -4, "Ballarpur Dispatch Gate", "Loaded onto MH-34 freight carrier"),
            (ShipmentStatus.IN_TRANSIT, -3, "Aurangabad Highway Plaza", "Passed midway checkpoint"),
            (ShipmentStatus.OUT_FOR_DELIVERY, -1, "Pune Distribution Center", "Assigned to local van"),
            (ShipmentStatus.DELIVERED, -1, "Pune Kirana Hub, Maharashtra", "Signed and received in full"),
        ],
    },
    {
        "shipment_id": "KM-1022",
        "product_name": "Thermal POS Billing Paper Rolls (80mm x 50m)",
        "supplier": "JK Paper Mills",
        "origin": "Songadh, Gujarat",
        "destination": "Mumbai Central Mart, Maharashtra",
        "quantity": 1200,
        "dispatch_date": _dt(-2, 10),
        "expected_delivery": _dt(0, 17),
        "status": ShipmentStatus.OUT_FOR_DELIVERY.value,
        "history": [
            (ShipmentStatus.CREATED, -3, "Songadh Packaging Unit", "POS rolls packed in 24 cartons"),
            (ShipmentStatus.DISPATCHED, -2, "Songadh Gate", "Dispatched via express courier"),
            (ShipmentStatus.IN_TRANSIT, -1, "Vapi Logistics Corridor", "Cleared interstate toll"),
            (ShipmentStatus.OUT_FOR_DELIVERY, 0, "Mumbai Central Hub", "Out for final store drop"),
        ],
    },
    {
        "shipment_id": "KM-1023",
        "product_name": "Unbleached Kraft Wrapping Paper Rolls (120 GSM)",
        "supplier": "Tamil Nadu Newsprint and Papers",
        "origin": "Karur, Tamil Nadu",
        "destination": "Bengaluru Whitefield Depot, Karnataka",
        "quantity": 320,
        "dispatch_date": _dt(-3, 7),
        "expected_delivery": _dt(-1, 16),
        "status": ShipmentStatus.DELAYED.value,
        "history": [
            (ShipmentStatus.CREATED, -4, "Karur Paper Mill", "Kraft paper rolls inspected"),
            (ShipmentStatus.DISPATCHED, -3, "Karur Freight Yard", "Departed toward Bengaluru"),
            (ShipmentStatus.IN_TRANSIT, -2, "Hosur Border Checkpost", "Heavy highway congestion reported"),
            (ShipmentStatus.DELAYED, -1, "Electronic City Bypass", "Delayed due to customs/weight check queue"),
        ],
    },
    {
        "shipment_id": "KM-1024",
        "product_name": "Premium A4 Multipurpose Paper 80 GSM",
        "supplier": "ITC Paperboards and Specialty Papers",
        "origin": "Bhadrachalam, Telangana",
        "destination": "Hyderabad Banjara Wholesale, Telangana",
        "quantity": 600,
        "dispatch_date": _dt(-1, 9),
        "expected_delivery": _dt(1, 15),
        "status": ShipmentStatus.IN_TRANSIT.value,
        "history": [
            (ShipmentStatus.CREATED, -2, "Bhadrachalam Mill", "600 reams palletized and barcoded"),
            (ShipmentStatus.DISPATCHED, -1, "Bhadrachalam Loading Bay", "Handed over to regional fleet"),
            (ShipmentStatus.IN_TRANSIT, 0, "Warangal Transit Hub", "En route to Hyderabad wholesale hub"),
        ],
    },
    {
        "shipment_id": "KM-1025",
        "product_name": "Corrugated Kraft Liner Paper Sheets",
        "supplier": "West Coast Paper Mills",
        "origin": "Dandeli, Karnataka",
        "destination": "Hubballi Retail Warehouse, Karnataka",
        "quantity": 800,
        "dispatch_date": _dt(0, 11),
        "expected_delivery": _dt(2, 18),
        "status": ShipmentStatus.DISPATCHED.value,
        "history": [
            (ShipmentStatus.CREATED, -1, "Dandeli Mill", "Corrugated liner bundle verified"),
            (ShipmentStatus.DISPATCHED, 0, "Dandeli Dispatch Dock", "Departed on scheduled truck"),
        ],
    },
    {
        "shipment_id": "KM-1026",
        "product_name": "Recycled Packing Tissue Paper Reams",
        "supplier": "Century Pulp and Paper",
        "origin": "Lalkua, Uttarakhand",
        "destination": "New Delhi Okhla Store, Delhi",
        "quantity": 950,
        "dispatch_date": _dt(1, 8),
        "expected_delivery": _dt(3, 19),
        "status": ShipmentStatus.CREATED.value,
        "history": [
            (ShipmentStatus.CREATED, 0, "Lalkua Warehouse", "Shipment manifest generated; awaiting truck"),
        ],
    },
    {
        "shipment_id": "KM-1027",
        "product_name": "White Duplex Paperboard 300 GSM",
        "supplier": "NR Agarwal Industries",
        "origin": "Vapi, Gujarat",
        "destination": "Ahmedabad Kirana Supply, Gujarat",
        "quantity": 400,
        "dispatch_date": _dt(-5, 6),
        "expected_delivery": _dt(-2, 14),
        "status": ShipmentStatus.DELIVERED.value,
        "history": [
            (ShipmentStatus.CREATED, -6, "Vapi Plant", "Order confirmed"),
            (ShipmentStatus.DISPATCHED, -5, "Vapi Gate", "Dispatched via NH-48"),
            (ShipmentStatus.IN_TRANSIT, -4, "Vadodara Hub", "In transit through Vadodara"),
            (ShipmentStatus.OUT_FOR_DELIVERY, -2, "Ahmedabad East Hub", "Out for delivery"),
            (ShipmentStatus.DELIVERED, -2, "Ahmedabad Kirana Supply, Gujarat", "Delivered ahead of schedule"),
        ],
    },
    {
        "shipment_id": "KM-1028",
        "product_name": "Butter & Greaseproof Wrapping Paper Rolls",
        "supplier": "Pudumjee Paper Products",
        "origin": "Thergaon, Pune",
        "destination": "Nashik Grocery Mart, Maharashtra",
        "quantity": 550,
        "dispatch_date": _dt(-2, 9),
        "expected_delivery": _dt(0, 18),
        "status": ShipmentStatus.IN_TRANSIT.value,
        "history": [
            (ShipmentStatus.CREATED, -3, "Pune Mill", "Food-grade wrapping rolls sealed"),
            (ShipmentStatus.DISPATCHED, -2, "Pune Dispatch", "Left Pune warehouse"),
            (ShipmentStatus.IN_TRANSIT, -1, "Chakan Freight Stop", "In transit on NH-60"),
        ],
    },
    {
        "shipment_id": "KM-1029",
        "product_name": "Carbonless 2-Ply Invoice Billing Paper",
        "supplier": "Seshasayee Paper and Boards",
        "origin": "Erode, Tamil Nadu",
        "destination": "Chennai Koyambedu Market, Tamil Nadu",
        "quantity": 700,
        "dispatch_date": _dt(-3, 12),
        "expected_delivery": _dt(-1, 20),
        "status": ShipmentStatus.CANCELLED.value,
        "history": [
            (ShipmentStatus.CREATED, -4, "Erode Mill", "Invoice billing paper order created"),
            (ShipmentStatus.CANCELLED, -3, "Erode Mill", "Order cancelled by buyer due to specification change"),
        ],
    },
    {
        "shipment_id": "KM-1030",
        "product_name": "Brown Grocery Carry Bag Paper (100 GSM)",
        "supplier": "Kuantum Papers",
        "origin": "Sailakhurd, Punjab",
        "destination": "Chandigarh Sector 26 Depot, Chandigarh",
        "quantity": 1100,
        "dispatch_date": _dt(-1, 7),
        "expected_delivery": _dt(0, 19),
        "status": ShipmentStatus.OUT_FOR_DELIVERY.value,
        "history": [
            (ShipmentStatus.CREATED, -2, "Sailakhurd Mill", "Kraft bag paper prepared"),
            (ShipmentStatus.DISPATCHED, -1, "Sailakhurd Gate", "Dispatched on morning carrier"),
            (ShipmentStatus.IN_TRANSIT, -1, "Rupnagar Corridor", "Smooth transit"),
            (ShipmentStatus.OUT_FOR_DELIVERY, 0, "Chandigarh Sector 26", "Arrived at local drop zone"),
        ],
    },
    {
        "shipment_id": "KM-1031",
        "product_name": "Legal Size Ledger Paper 90 GSM",
        "supplier": "Andhra Paper Limited",
        "origin": "Rajahmundry, Andhra Pradesh",
        "destination": "Vijayawada Wholesale Plaza, Andhra Pradesh",
        "quantity": 380,
        "dispatch_date": _dt(-4, 10),
        "expected_delivery": _dt(-2, 16),
        "status": ShipmentStatus.DELIVERED.value,
        "history": [
            (ShipmentStatus.CREATED, -5, "Rajahmundry Mill", "Ledger paper reams packed"),
            (ShipmentStatus.DISPATCHED, -4, "Rajahmundry Gate", "Truck departed"),
            (ShipmentStatus.IN_TRANSIT, -3, "Eluru Highway", "Crossed Eluru"),
            (ShipmentStatus.DELIVERED, -2, "Vijayawada Wholesale Plaza", "Delivered and signed"),
        ],
    },
    {
        "shipment_id": "KM-1032",
        "product_name": "Coated Glossy Label Sticker Paper",
        "supplier": "Orient Paper Mills",
        "origin": "Amlai, Madhya Pradesh",
        "destination": "Indore Rajwada Traders, Madhya Pradesh",
        "quantity": 260,
        "dispatch_date": _dt(-2, 8),
        "expected_delivery": _dt(0, 12),
        "status": ShipmentStatus.DELAYED.value,
        "history": [
            (ShipmentStatus.CREATED, -3, "Amlai Facility", "Sticker sheets moisture-wrapped"),
            (ShipmentStatus.DISPATCHED, -2, "Amlai Bay", "Departed for Indore"),
            (ShipmentStatus.IN_TRANSIT, -1, "Bhopal Ring Road", "Vehicle tyre maintenance halt"),
            (ShipmentStatus.DELAYED, 0, "Dewas Bypass", "Delayed by 6 hours due to repair"),
        ],
    },
    {
        "shipment_id": "KM-1033",
        "product_name": "Standard Newsprint Paper Reels (48.8 GSM)",
        "supplier": "Emami Paper Mills",
        "origin": "Balasore, Odisha",
        "destination": "Kolkata Burrabazar Hub, West Bengal",
        "quantity": 180,
        "dispatch_date": _dt(-1, 6),
        "expected_delivery": _dt(1, 14),
        "status": ShipmentStatus.IN_TRANSIT.value,
        "history": [
            (ShipmentStatus.CREATED, -2, "Balasore Mill", "Newsprint reels strapped"),
            (ShipmentStatus.DISPATCHED, -1, "Balasore Yard", "Dispatched via NH-16"),
            (ShipmentStatus.IN_TRANSIT, 0, "Kharagpur Checkpoint", "On schedule toward Kolkata"),
        ],
    },
    {
        "shipment_id": "KM-1034",
        "product_name": "Thermal Barcode Label Paper Rolls",
        "supplier": "JK Paper Mills",
        "origin": "Rayagada, Odisha",
        "destination": "Visakhapatnam Retail Hub, Andhra Pradesh",
        "quantity": 840,
        "dispatch_date": _dt(0, 9),
        "expected_delivery": _dt(2, 16),
        "status": ShipmentStatus.DISPATCHED.value,
        "history": [
            (ShipmentStatus.CREATED, -1, "Rayagada Unit", "Barcode rolls packed"),
            (ShipmentStatus.DISPATCHED, 0, "Rayagada Dispatch", "Left mill gate"),
        ],
    },
    {
        "shipment_id": "KM-1035",
        "product_name": "Folded Napkin & Tissue Paper Packs",
        "supplier": "Satia Industries",
        "origin": "Muktsar, Punjab",
        "destination": "Jaipur Johari Mart, Rajasthan",
        "quantity": 1500,
        "dispatch_date": _dt(1, 10),
        "expected_delivery": _dt(4, 18),
        "status": ShipmentStatus.CREATED.value,
        "history": [
            (ShipmentStatus.CREATED, 0, "Muktsar Plant", "Order queued for morning dispatch"),
        ],
    },
    {
        "shipment_id": "KM-1036",
        "product_name": "A3 Office Bond Paper 100 GSM",
        "supplier": "Bilt Graphic Paper Products",
        "origin": "Yamunanagar, Haryana",
        "destination": "Gurugram Cyber Hub Mart, Haryana",
        "quantity": 290,
        "dispatch_date": _dt(-3, 8),
        "expected_delivery": _dt(-1, 17),
        "status": ShipmentStatus.DELIVERED.value,
        "history": [
            (ShipmentStatus.CREATED, -4, "Yamunanagar Mill", "Bond paper packed"),
            (ShipmentStatus.DISPATCHED, -3, "Yamunanagar Gate", "Carrier departed"),
            (ShipmentStatus.IN_TRANSIT, -2, "Karnal Highway", "Passed Karnal"),
            (ShipmentStatus.DELIVERED, -1, "Gurugram Cyber Hub Mart", "Delivery confirmed"),
        ],
    },
    {
        "shipment_id": "KM-1037",
        "product_name": "Kraft Paper Honeycomb Cushioning Rolls",
        "supplier": "Star Paper Mills",
        "origin": "Saharanpur, Uttar Pradesh",
        "destination": "Lucknow Aminabad Stores, Uttar Pradesh",
        "quantity": 420,
        "dispatch_date": _dt(-1, 11),
        "expected_delivery": _dt(2, 17),
        "status": ShipmentStatus.IN_TRANSIT.value,
        "history": [
            (ShipmentStatus.CREATED, -2, "Saharanpur Mill", "Honeycomb kraft rolls prepared"),
            (ShipmentStatus.DISPATCHED, -1, "Saharanpur Gate", "Dispatched via expressway"),
            (ShipmentStatus.IN_TRANSIT, 0, "Bareilly Transit Point", "In transit toward Lucknow"),
        ],
    },
    {
        "shipment_id": "KM-1038",
        "product_name": "Parchment Baking & Deli Paper Sheets",
        "supplier": "Pudumjee Paper Products",
        "origin": "Pune, Maharashtra",
        "destination": "Surat Textile & Kirana Hub, Gujarat",
        "quantity": 510,
        "dispatch_date": _dt(-2, 7),
        "expected_delivery": _dt(0, 15),
        "status": ShipmentStatus.OUT_FOR_DELIVERY.value,
        "history": [
            (ShipmentStatus.CREATED, -3, "Pune Plant", "Parchment boxes sealed"),
            (ShipmentStatus.DISPATCHED, -2, "Pune Logistics Gate", "Dispatched"),
            (ShipmentStatus.IN_TRANSIT, -1, "Navsari Highway", "Crossed Navsari"),
            (ShipmentStatus.OUT_FOR_DELIVERY, 0, "Surat City Depot", "Out for delivery to recipient"),
        ],
    },
    {
        "shipment_id": "KM-1039",
        "product_name": "Recycled Greyboard Partition Sheets",
        "supplier": "Genus Paper and Boards",
        "origin": "Moradabad, Uttar Pradesh",
        "destination": "Noida Sector 18 Wholesale, Uttar Pradesh",
        "quantity": 640,
        "dispatch_date": _dt(-2, 13),
        "expected_delivery": _dt(-1, 19),
        "status": ShipmentStatus.DELAYED.value,
        "history": [
            (ShipmentStatus.CREATED, -3, "Moradabad Mill", "Greyboard sheets stacked"),
            (ShipmentStatus.DISPATCHED, -2, "Moradabad Gate", "Left mill"),
            (ShipmentStatus.IN_TRANSIT, -1, "Hapur Toll", "Fog slowdown along NH-9"),
            (ShipmentStatus.DELAYED, 0, "Ghaziabad Border", "Delayed due to heavy morning fog"),
        ],
    },
    {
        "shipment_id": "KM-1040",
        "product_name": "Sublimation & Packaging Kraft Paper",
        "supplier": "Ruchira Papers",
        "origin": "Kala Amb, Himachal Pradesh",
        "destination": "Ludhiana Wholesale Depot, Punjab",
        "quantity": 730,
        "dispatch_date": _dt(0, 14),
        "expected_delivery": _dt(2, 18),
        "status": ShipmentStatus.DISPATCHED.value,
        "history": [
            (ShipmentStatus.CREATED, -1, "Kala Amb Facility", "Kraft reels tagged"),
            (ShipmentStatus.DISPATCHED, 0, "Kala Amb Gate", "Dispatched via Ambala corridor"),
        ],
    },
]


SUPPLIER_ID_MAP: dict[str, str] = {
    "Bilt Graphic Paper Products": "SUP001",
    "JK Paper Mills": "SUP002",
    "Tamil Nadu Newsprint and Papers": "SUP003",
    "ITC Paperboards and Specialty Papers": "SUP004",
    "West Coast Paper Mills": "SUP005",
    "Century Pulp and Paper": "SUP006",
    "NR Agarwal Industries": "SUP007",
    "Pudumjee Paper Products": "SUP008",
    "Seshasayee Paper and Boards": "SUP009",
    "Kuantum Papers": "SUP010",
    "Andhra Paper Limited": "SUP011",
    "Orient Paper Mills": "SUP012",
    "Emami Paper Mills": "SUP013",
    "Satia Industries": "SUP014",
    "Star Paper Mills": "SUP015",
    "Genus Paper and Boards": "SUP016",
    "Ruchira Papers": "SUP017",
}


def seed_database_if_empty(db: Session) -> int:
    """Insert 20 synthetic paper shipment records if the shipments table is empty."""
    existing_count = db.query(Shipment).count()
    if existing_count > 0:
        return 0

    inserted = 0
    for item in SEED_SHIPMENTS:
        history_items = item["history"]
        first_ts = _dt(history_items[0][1], 8)
        last_ts = _dt(history_items[-1][1], 14)
        actual_delivery = (
            _dt(history_items[-1][1], 6 + len(history_items) - 1)
            if item["status"] == ShipmentStatus.DELIVERED.value
            else None
        )

        shipment = Shipment(
            shipment_id=item["shipment_id"],
            product_name=item["product_name"],
            supplier=item["supplier"],
            supplier_id=SUPPLIER_ID_MAP.get(item["supplier"]),
            origin=item["origin"],
            destination=item["destination"],
            quantity=item["quantity"],
            dispatch_date=item["dispatch_date"],
            expected_delivery=item["expected_delivery"],
            actual_delivery=actual_delivery,
            transport_mode="Truck",
            status=item["status"],
            status_code=STATUS_TO_ENUM[item["status"]],
            created_at=first_ts,
            updated_at=last_ts,
        )
        db.add(shipment)
        db.flush()

        for idx, (hist_status, day_offset, location, remarks) in enumerate(history_items):
            hist_ts = _dt(day_offset, 6 + idx)
            history = ShipmentHistory(
                shipment_id=shipment.shipment_id,
                status=hist_status.value,
                status_code=STATUS_TO_ENUM[hist_status.value],
                location=location,
                remarks=remarks,
                updated_by="seed-system",
                timestamp=hist_ts,
            )
            db.add(history)

        inserted += 1

    db.commit()
    return inserted
