"""SQLAlchemy ORM models and blockchain status enum mappings."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String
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
