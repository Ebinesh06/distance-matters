"""Pydantic v2 request and response schemas with input validation."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from models import ShipmentStatus


class InventoryCreate(BaseModel):
    product_id: str = Field(..., min_length=1, max_length=64)
    product_name: str = Field(..., min_length=1, max_length=200)
    sku: str = Field(..., min_length=1, max_length=100)
    current_stock: float = Field(..., ge=0)
    unit: str = Field(..., min_length=1, max_length=32)
    warehouse: str = Field(..., min_length=1, max_length=150)
    minimum_stock_level: float = Field(default=0, ge=0)
    safety_stock: float = Field(default=0, ge=0)
    supplier_id: Optional[str] = None
    supplier_lead_time: int = Field(default=0, ge=0)
    incoming_stock: float = Field(default=0, ge=0)


class StockUpdate(BaseModel):
    movement_type: str = Field(..., pattern="^(CONSUMPTION|INCOMING)$")
    quantity: float = Field(..., gt=0)
    reason: Optional[str] = None


class ShipmentInventoryMapping(BaseModel):
    shipment_id: str
    quantity: float = Field(..., gt=0)


class InventoryPredictionRequest(BaseModel):
    product_id: str
    historical_consumption: list[float] = Field(default_factory=list)
    prediction_horizon_days: int = Field(default=30, ge=1, le=365)


class InventoryPredictionResponse(BaseModel):
    product_id: str
    predicted_daily_demand: float
    predicted_stockout_date: Optional[datetime] = None
    days_until_stockout: Optional[float] = None
    shortage_probability: float = Field(..., ge=0, le=1)
    risk_level: str
    recommended_reorder_quantity: float = Field(..., ge=0)


def _clean_required_text(value: str, field_name: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_name} must not be empty.")
    return cleaned


class ShipmentCreate(BaseModel):
    """Payload for creating a new shipment."""

    shipment_id: Optional[str] = Field(
        default=None,
        min_length=3,
        max_length=64,
        description="Unique tracking code (e.g., KM-1045). Auto-generated if omitted.",
        examples=["KM-1045"],
    )
    product_name: str = Field(..., min_length=2, max_length=200, examples=["A4 Copier Paper 75 GSM"])
    supplier: str = Field(..., min_length=2, max_length=200, examples=["Bilt Graphic Paper Products"])
    origin: str = Field(..., min_length=2, max_length=150, examples=["Ballarpur, Maharashtra"])
    destination: str = Field(..., min_length=2, max_length=150, examples=["Pune Hub, Maharashtra"])
    quantity: int = Field(..., gt=0, le=1_000_000, examples=[500])
    dispatch_date: datetime = Field(..., examples=["2026-12-17T08:00:00Z"])
    expected_delivery: datetime = Field(..., examples=["2026-12-20T18:00:00Z"])
    status: ShipmentStatus = Field(default=ShipmentStatus.CREATED, examples=["CREATED"])
    location: Optional[str] = Field(default=None, max_length=150, examples=["Ballarpur Warehouse"])
    remarks: Optional[str] = Field(default=None, max_length=500, examples=["Shipment registered and palletized"])
    supplier_id: Optional[str] = Field(default=None, max_length=64, examples=["SUP001"])
    distance_km: Optional[float] = Field(default=None, gt=0, le=50000, examples=[450.0])
    weather: Optional[str] = Field(default=None, max_length=100, examples=["Clear"])
    traffic: Optional[str] = Field(default=None, max_length=100, examples=["Moderate"])
    transport_mode: Optional[str] = Field(default=None, max_length=100, examples=["Truck"])
    actual_delivery: Optional[datetime] = Field(default=None, examples=[None])

    @field_validator("shipment_id")
    @classmethod
    def validate_shipment_id(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("shipment_id must not be blank.")
        return cleaned

    @field_validator("product_name", "supplier", "origin", "destination")
    @classmethod
    def validate_text_fields(cls, value: str, info) -> str:
        return _clean_required_text(value, info.field_name)

    @model_validator(mode="after")
    def validate_dates(self) -> "ShipmentCreate":
        if self.expected_delivery < self.dispatch_date:
            raise ValueError("expected_delivery must be on or after dispatch_date.")
        return self


class ShipmentStatusUpdate(BaseModel):
    """Payload for updating a shipment's status."""

    status: ShipmentStatus = Field(..., examples=["IN_TRANSIT"])
    location: Optional[str] = Field(default=None, max_length=150, examples=["Nagpur Transit Hub"])
    remarks: Optional[str] = Field(
        default=None, max_length=500, examples=["Departed Nagpur sorting center on schedule"]
    )
    updated_by: Optional[str] = Field(default="operator", max_length=100, examples=["dispatch-desk"])
    actual_delivery: Optional[datetime] = Field(default=None, examples=["2026-12-20T16:30:00Z"])

    @field_validator("location", "remarks", "updated_by")
    @classmethod
    def strip_optional_text(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class ShipmentHistoryResponse(BaseModel):
    """Single timestamped status history entry."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    shipment_id: str
    status: str
    status_code: int
    location: Optional[str] = None
    remarks: Optional[str] = None
    updated_by: Optional[str] = None
    timestamp: datetime


class ShipmentResponse(BaseModel):
    """Standard shipment representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    shipment_id: str
    product_name: str
    supplier: str
    origin: str
    destination: str
    quantity: int
    dispatch_date: datetime
    expected_delivery: datetime
    status: str
    status_code: int
    supplier_id: Optional[str] = None
    distance_km: Optional[float] = None
    weather: Optional[str] = None
    traffic: Optional[str] = None
    transport_mode: Optional[str] = None
    actual_delivery: Optional[datetime] = None
    delay_probability: Optional[float] = None
    risk_level: Optional[str] = None
    predicted_delay_days: Optional[float] = None
    prediction_timestamp: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class ShipmentListResponse(BaseModel):
    """Paginated/filtered list of shipments."""

    total: int
    items: list[ShipmentResponse]


class DashboardStatsResponse(BaseModel):
    """Aggregated metrics for the KiranaMate dashboard."""

    total_shipments: int
    active_shipments: int
    delivered_count: int
    delayed_count: int
    cancelled_count: int
    in_transit_count: int
    total_quantity: int
    on_time_rate: float
    status_breakdown: dict[str, int]
    status_enum_mapping: dict[str, int]
    recent_updates: list[ShipmentHistoryResponse]


class BlockchainVerificationResponse(BaseModel):
    """Blockchain verification adapter response."""

    shipment_id: str
    available: bool
    status: str
    message: str
    adapter: str
    expected_status: str
    expected_status_code: int
    blockchain_status: Optional[str] = None
    blockchain_status_code: Optional[int] = None
    tx_hash: Optional[str] = None
    contract_address: Optional[str] = None
    network: Optional[str] = None
    verified_at: Optional[datetime] = None
    details: Optional[dict[str, Any]] = None


class BlockchainInventoryEventRequest(BaseModel):
    """Request accepted by the separate local audit-chain application."""

    event_type: str = Field(..., min_length=1, max_length=64)
    product_id: str = Field(..., min_length=1, max_length=64)
    product_name: str = Field(..., min_length=1, max_length=200)
    quantity: Optional[float] = None
    unit: Optional[str] = Field(default=None, max_length=32)
    supplier_id: Optional[str] = Field(default=None, max_length=64)
    recorded_by: str = Field(default="KiranaMate backend", max_length=100)
    details: dict[str, Any] = Field(default_factory=dict)


class SupplierEmailDraftRequest(BaseModel):
    """Explicit, user-provided supplier email draft context."""

    supplier_id: Optional[str] = Field(default=None, max_length=64)
    supplier_name: str = Field(..., min_length=1, max_length=200)
    to_email: str = Field(
        ...,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
        max_length=254,
    )
    product_id: str = Field(..., min_length=1, max_length=64)
    product_name: str = Field(..., min_length=1, max_length=200)
    alert_type: str = Field(
        ...,
        pattern=r"^(LOW_STOCK|STOCKOUT|RESTOCK_RECOMMENDATION)$",
    )
    current_stock: float = Field(..., ge=0)
    incoming_stock: float = Field(default=0, ge=0)
    minimum_stock_level: float = Field(default=0, ge=0)
    unit: str = Field(default="units", min_length=1, max_length=32)
    recommended_reorder_quantity: float = Field(..., ge=0)


class SupplierEmailDraftResponse(BaseModel):
    to: str
    subject: str
    body: str
    mailto_url: str


class MLPredictionResponse(BaseModel):
    """ML delay prediction adapter response."""

    shipment_id: str
    available: bool
    status: str
    message: str
    adapter: str
    delay_risk: Optional[str] = None
    delay_probability: Optional[float] = None
    predicted_delivery: Optional[datetime] = None
    confidence: Optional[float] = None
    model_version: Optional[str] = None
    factors: Optional[list[str]] = None
    details: Optional[dict[str, Any]] = None


class HealthResponse(BaseModel):
    """API health check response."""

    status: str
    service: str
    database: str
    websocket_connections: int
    adapters: dict[str, dict[str, Any]]
    timestamp: datetime


class StatusDistributionItem(BaseModel):
    """Status count bucket formatted for Recharts BarChart/PieChart."""

    status: str
    status_code: int
    count: int


class DailyTrendItem(BaseModel):
    """Daily shipment trend point formatted for Recharts LineChart."""

    date: str
    total: int
    delivered: int
    delayed: int
    in_transit: int


class SupplierDistributionItem(BaseModel):
    """Supplier-wise shipment volume bucket formatted for Recharts BarChart."""

    supplier_id: Optional[str] = None
    supplier_name: str
    total_shipments: int
    delivered_shipments: int
    delayed_shipments: int


class AIAnalyticsResponse(BaseModel):
    """Structured analytics response for dashboard cards and Recharts visualizations."""

    total_shipments: int
    delivered_shipments: int
    in_transit_shipments: int
    delayed_shipments: int
    pending_shipments: int
    cancelled_shipments: int
    on_time_delivery_rate: Optional[float] = None
    average_actual_delay_days: Optional[float] = None
    high_risk_shipments: int
    status_distribution: list[StatusDistributionItem]
    daily_trends: list[DailyTrendItem]
    supplier_distribution: list[SupplierDistributionItem]


class SupplierPerformanceItem(BaseModel):
    """Supplier reliability metrics derived strictly from persisted shipment records."""

    supplier_id: Optional[str] = None
    supplier_name: str
    total_shipments: int
    delivered_shipments: int
    delayed_shipments: int
    on_time_rate: Optional[float] = None
    average_delay_days: Optional[float] = None
    reliability_score: Optional[float] = None


class SupplierPerformanceResponse(BaseModel):
    """Aggregated supplier performance report and scoring methodology."""

    total_suppliers: int
    reliability_methodology: str
    suppliers: list[SupplierPerformanceItem]


class AIPredictDelayRequest(BaseModel):
    """Input payload for POST /ai/predict-delay."""

    supplier_id: str = Field(..., min_length=1, max_length=64, examples=["SUP001"])
    distance_km: float = Field(..., gt=0, le=50000, examples=[450])
    weather: str = Field(..., min_length=1, max_length=100, examples=["Heavy Rain"])
    traffic: str = Field(..., min_length=1, max_length=100, examples=["High"])
    transport_mode: str = Field(..., min_length=1, max_length=100, examples=["Truck"])
    shipment_id: Optional[str] = Field(default=None, min_length=1, max_length=64, examples=["KM-1024"])

    @field_validator("supplier_id", "weather", "traffic", "transport_mode")
    @classmethod
    def validate_required_strings(cls, value: str, info) -> str:
        return _clean_required_text(value, info.field_name)

    @field_validator("shipment_id")
    @classmethod
    def validate_optional_shipment_id(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip().upper()
        if not cleaned:
            raise ValueError("shipment_id must not be blank.")
        return cleaned


class AIPredictDelayResponse(BaseModel):
    """Validated ML prediction output returned by POST /ai/predict-delay."""

    shipment_id: Optional[str] = None
    delay_probability: float = Field(..., ge=0.0, le=1.0)
    risk_level: str
    predicted_delay_days: int | float


class HighRiskShipmentItem(BaseModel):
    """Active shipment flagged with a valid HIGH-risk prediction."""

    shipment_id: str
    product_name: str
    supplier: str
    supplier_id: Optional[str] = None
    origin: str
    destination: str
    status: str
    status_code: int
    expected_delivery: datetime
    delay_probability: float = Field(..., ge=0.0, le=1.0)
    risk_level: str
    predicted_delay_days: Optional[int | float] = None
    prediction_timestamp: Optional[datetime] = None
    weather: Optional[str] = None
    traffic: Optional[str] = None
    transport_mode: Optional[str] = None
    distance_km: Optional[float] = None


class HighRiskShipmentsResponse(BaseModel):
    """List of active high-risk shipments sorted by descending delay_probability."""

    threshold_low_max: float
    threshold_medium_max: float
    threshold_high_min: float
    count: int
    items: list[HighRiskShipmentItem]
