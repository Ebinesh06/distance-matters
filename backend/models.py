"""SQLAlchemy ORM models and blockchain status enum mappings."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Text, Boolean, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database import Base


class ShipmentStatus(str, Enum):
    """Canonical shipment statuses aligned with smart contract enum values."""

    CREATED = "CREATED"
    DISPATCHED = "DISPATCHED"
    IN_TRANSIT = "IN_TRANSIT"
    OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY"
    DELIVERED = "DELIVERED"
    DELAYED = "DELAYED"
    CANCELLED = "CANCELLED"


STATUS_TO_ENUM: dict[str, int] = {
    ShipmentStatus.CREATED.value: 0,
    ShipmentStatus.DISPATCHED.value: 1,
    ShipmentStatus.IN_TRANSIT.value: 2,
    ShipmentStatus.OUT_FOR_DELIVERY.value: 3,
    ShipmentStatus.DELIVERED.value: 4,
    ShipmentStatus.DELAYED.value: 5,
    ShipmentStatus.CANCELLED.value: 6,
}

ENUM_TO_STATUS: dict[int, str] = {code: status for status, code in STATUS_TO_ENUM.items()}


def utc_now() -> datetime:
    """Return current timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)


class Shipment(Base):
    """Shipment master record."""

    __tablename__ = "shipments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    shipment_id: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    product_name: Mapped[str] = mapped_column(String(200), nullable=False)
    supplier: Mapped[str] = mapped_column(String(200), nullable=False)
    origin: Mapped[str] = mapped_column(String(150), nullable=False)
    destination: Mapped[str] = mapped_column(String(150), nullable=False)
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    dispatch_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    expected_delivery: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(
        String(32), nullable=False, default=ShipmentStatus.CREATED.value, index=True
    )
    status_code: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    # Extended logistics & AI prediction columns
    supplier_id: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    distance_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    weather: Mapped[str | None] = mapped_column(String(100), nullable=True)
    traffic: Mapped[str | None] = mapped_column(String(100), nullable=True)
    transport_mode: Mapped[str | None] = mapped_column(String(100), nullable=True)
    actual_delivery: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    delay_probability: Mapped[float | None] = mapped_column(Float, nullable=True)
    risk_level: Mapped[str | None] = mapped_column(String(16), nullable=True)
    predicted_delay_days: Mapped[float | None] = mapped_column(Float, nullable=True)
    prediction_timestamp: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    history_entries: Mapped[list["ShipmentHistory"]] = relationship(
        "ShipmentHistory",
        back_populates="shipment",
        cascade="all, delete-orphan",
        order_by="ShipmentHistory.timestamp.asc(), ShipmentHistory.id.asc()",
    )


class ShipmentHistory(Base):
    """Immutable timestamped audit trail of shipment status transitions."""

    __tablename__ = "shipment_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    shipment_id: Mapped[str] = mapped_column(
        String(64),
        ForeignKey("shipments.shipment_id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    status_code: Mapped[int] = mapped_column(Integer, nullable=False)
    location: Mapped[str | None] = mapped_column(String(150), nullable=True)
    remarks: Mapped[str | None] = mapped_column(String(500), nullable=True)
    updated_by: Mapped[str | None] = mapped_column(String(100), nullable=True, default="system")
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )

    shipment: Mapped[Shipment] = relationship("Shipment", back_populates="history_entries")


class InventoryItem(Base):
    __tablename__ = "inventory_items"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    product_id: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    product_name: Mapped[str] = mapped_column(String(200), nullable=False)
    sku: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    current_stock: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    unit: Mapped[str] = mapped_column(String(32), nullable=False)
    warehouse: Mapped[str] = mapped_column(String(150), nullable=False)
    minimum_stock_level: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    safety_stock: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    supplier_id: Mapped[str | None] = mapped_column(String(64))
    supplier_lead_time: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    incoming_stock: Mapped[float] = mapped_column(Float, nullable=False, default=0)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


class StockMovement(Base):
    __tablename__ = "stock_movements"
    __table_args__ = (UniqueConstraint("source_shipment_id", name="uq_stock_source_shipment"),)
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    inventory_item_id: Mapped[int] = mapped_column(ForeignKey("inventory_items.id"), index=True)
    movement_type: Mapped[str] = mapped_column(String(20), nullable=False)
    quantity: Mapped[float] = mapped_column(Float, nullable=False)
    reason: Mapped[str | None] = mapped_column(String(300))
    source_shipment_id: Mapped[str | None] = mapped_column(ForeignKey("shipments.shipment_id"), nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class ShipmentInventoryLink(Base):
    __tablename__ = "shipment_inventory_links"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    shipment_id: Mapped[str] = mapped_column(ForeignKey("shipments.shipment_id"), unique=True)
    inventory_item_id: Mapped[int] = mapped_column(ForeignKey("inventory_items.id"))
    quantity: Mapped[float] = mapped_column(Float, nullable=False, default=0)


class InventoryPrediction(Base):
    __tablename__ = "inventory_predictions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    inventory_item_id: Mapped[int] = mapped_column(ForeignKey("inventory_items.id"), index=True)
    predicted_daily_demand: Mapped[float] = mapped_column(Float, nullable=False)
    predicted_stockout_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    days_until_stockout: Mapped[float | None] = mapped_column(Float)
    shortage_probability: Mapped[float] = mapped_column(Float, nullable=False)
    risk_level: Mapped[str] = mapped_column(String(16), nullable=False)
    recommended_reorder_quantity: Mapped[float] = mapped_column(Float, nullable=False)
    reason: Mapped[str] = mapped_column(String(300), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class BlockchainSyncEvent(Base):
    """Durable pending/failed synchronization record for the local audit chain."""

    __tablename__ = "blockchain_sync_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    operation: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(32), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    payload_json: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="PENDING", index=True
    )
    attempts: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    last_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    response_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utc_now,
        onupdate=utc_now,
    )
