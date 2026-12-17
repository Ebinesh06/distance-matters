"""AI analytics, supplier performance, prediction persistence, and risk alerting logic."""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from models import STATUS_TO_ENUM, Shipment, ShipmentStatus
from schemas import (
    AIAnalyticsResponse,
    AIPredictDelayRequest,
    AIPredictDelayResponse,
    DailyTrendItem,
    HighRiskShipmentItem,
    HighRiskShipmentsResponse,
    StatusDistributionItem,
    SupplierDistributionItem,
    SupplierPerformanceItem,
    SupplierPerformanceResponse,
)
from services.ml_service import (
    RISK_HIGH_MIN,
    RISK_LOW_MAX,
    RISK_MEDIUM_MAX,
    predict_delay as ml_predict_delay,
)
from services.seed_data import SUPPLIER_ID_MAP

ACTIVE_STATUSES = {
    ShipmentStatus.CREATED.value,
    ShipmentStatus.DISPATCHED.value,
    ShipmentStatus.IN_TRANSIT.value,
    ShipmentStatus.OUT_FOR_DELIVERY.value,
    ShipmentStatus.DELAYED.value,
}

RELIABILITY_METHODOLOGY = (
    "Computed only for suppliers with completed (DELIVERED) shipments that record both "
    "actual_delivery and expected_delivery; otherwise null. Formula: "
    "clamp(0, 100, 0.70 * on_time_rate + 0.30 * max(0, 100 - average_delay_days * 15) "
    "- (delayed_shipments / total_shipments) * 10)."
)


def _ensure_utc(dt: datetime) -> datetime:
    """Normalize naive/aware datetimes to UTC so subtraction is always safe."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _is_valid_high_risk(shipment: Shipment) -> bool:
    """Check whether an active shipment has a valid HIGH risk prediction."""
    if shipment.status not in ACTIVE_STATUSES:
        return False
    if shipment.delay_probability is None:
        return False
    if not (0.0 <= shipment.delay_probability <= 1.0):
        return False
    return shipment.delay_probability >= RISK_HIGH_MIN or (
        isinstance(shipment.risk_level, str) and shipment.risk_level.upper() == "HIGH"
    )


def _resolve_supplier_id(shipments: list[Shipment], supplier_name: str) -> Optional[str]:
    """Return stored supplier_id if present, else fallback to deterministic supplier ID map."""
    for s in shipments:
        if s.supplier_id:
            return s.supplier_id
    return SUPPLIER_ID_MAP.get(supplier_name)


def _completed_delay_metrics(
    shipments: list[Shipment],
) -> tuple[Optional[float], Optional[float]]:
    """Compute (on_time_rate, average_delay_days) strictly from completed shipments."""
    completed = [
        s
        for s in shipments
        if s.status == ShipmentStatus.DELIVERED.value
        and s.actual_delivery is not None
        and s.expected_delivery is not None
    ]
    if not completed:
        return None, None

    on_time_count = 0
    delay_days_list: list[float] = []
    for s in completed:
        actual = _ensure_utc(s.actual_delivery)  # type: ignore[arg-type]
        expected = _ensure_utc(s.expected_delivery)
        if actual <= expected:
            on_time_count += 1
        delay_seconds = max(0.0, (actual - expected).total_seconds())
        delay_days_list.append(delay_seconds / 86400.0)

    on_time_rate = round((on_time_count / len(completed)) * 100.0, 2)
    avg_delay_days = round(sum(delay_days_list) / len(completed), 2)
    return on_time_rate, avg_delay_days


def get_ai_analytics(db: Session) -> AIAnalyticsResponse:
    """Calculate analytics from actual SQLite records for dashboard cards & Recharts."""
    shipments = db.query(Shipment).all()

    status_counts: dict[str, int] = {s.value: 0 for s in ShipmentStatus}
    for s in shipments:
        status_counts[s.status] = status_counts.get(s.status, 0) + 1

    total_shipments = len(shipments)
    delivered_shipments = status_counts[ShipmentStatus.DELIVERED.value]
    in_transit_shipments = (
        status_counts[ShipmentStatus.IN_TRANSIT.value]
        + status_counts[ShipmentStatus.OUT_FOR_DELIVERY.value]
    )
    delayed_shipments = status_counts[ShipmentStatus.DELAYED.value]
    pending_shipments = (
        status_counts[ShipmentStatus.CREATED.value]
        + status_counts[ShipmentStatus.DISPATCHED.value]
    )
    cancelled_shipments = status_counts[ShipmentStatus.CANCELLED.value]

    on_time_delivery_rate, average_actual_delay_days = _completed_delay_metrics(shipments)
    high_risk_shipments = sum(1 for s in shipments if _is_valid_high_risk(s))

    status_distribution = [
        StatusDistributionItem(
            status=st.value,
            status_code=STATUS_TO_ENUM[st.value],
            count=status_counts[st.value],
        )
        for st in ShipmentStatus
    ]

    daily_buckets: dict[str, dict[str, int]] = defaultdict(
        lambda: {"total": 0, "delivered": 0, "delayed": 0, "in_transit": 0}
    )
    supplier_buckets: dict[str, list[Shipment]] = defaultdict(list)

    for s in shipments:
        date_key = _ensure_utc(s.dispatch_date).date().isoformat()
        daily_buckets[date_key]["total"] += 1
        if s.status == ShipmentStatus.DELIVERED.value:
            daily_buckets[date_key]["delivered"] += 1
        elif s.status == ShipmentStatus.DELAYED.value:
            daily_buckets[date_key]["delayed"] += 1
        elif s.status in {
            ShipmentStatus.IN_TRANSIT.value,
            ShipmentStatus.OUT_FOR_DELIVERY.value,
        }:
            daily_buckets[date_key]["in_transit"] += 1

        supplier_buckets[s.supplier].append(s)

    daily_trends = [
        DailyTrendItem(
            date=date_str,
            total=counts["total"],
            delivered=counts["delivered"],
            delayed=counts["delayed"],
            in_transit=counts["in_transit"],
        )
        for date_str, counts in sorted(daily_buckets.items(), key=lambda kv: kv[0])
    ]

    supplier_distribution = []
    for supplier_name, items in supplier_buckets.items():
        supplier_distribution.append(
            SupplierDistributionItem(
                supplier_id=_resolve_supplier_id(items, supplier_name),
                supplier_name=supplier_name,
                total_shipments=len(items),
                delivered_shipments=sum(
                    1 for s in items if s.status == ShipmentStatus.DELIVERED.value
                ),
                delayed_shipments=sum(
                    1 for s in items if s.status == ShipmentStatus.DELAYED.value
                ),
            )
        )
    supplier_distribution.sort(key=lambda item: (-item.total_shipments, item.supplier_name))

    return AIAnalyticsResponse(
        total_shipments=total_shipments,
        delivered_shipments=delivered_shipments,
        in_transit_shipments=in_transit_shipments,
        delayed_shipments=delayed_shipments,
        pending_shipments=pending_shipments,
        cancelled_shipments=cancelled_shipments,
        on_time_delivery_rate=on_time_delivery_rate,
        average_actual_delay_days=average_actual_delay_days,
        high_risk_shipments=high_risk_shipments,
        status_distribution=status_distribution,
        daily_trends=daily_trends,
        supplier_distribution=supplier_distribution,
    )


def get_supplier_performance(db: Session) -> SupplierPerformanceResponse:
    """Compute per-supplier performance metrics strictly from persisted database records."""
    shipments = db.query(Shipment).all()
    supplier_buckets: dict[str, list[Shipment]] = defaultdict(list)
    for s in shipments:
        supplier_buckets[s.supplier].append(s)

    suppliers: list[SupplierPerformanceItem] = []
    for supplier_name, items in supplier_buckets.items():
        total_count = len(items)
        delivered_count = sum(
            1 for s in items if s.status == ShipmentStatus.DELIVERED.value
        )
        delayed_count = sum(1 for s in items if s.status == ShipmentStatus.DELAYED.value)
        on_time_rate, avg_delay_days = _completed_delay_metrics(items)

        reliability_score: Optional[float] = None
        if on_time_rate is not None and avg_delay_days is not None and total_count > 0:
            timeliness_component = max(0.0, 100.0 - (avg_delay_days * 15.0))
            active_delay_penalty = (delayed_count / total_count) * 10.0
            raw_score = (
                (0.70 * on_time_rate)
                + (0.30 * timeliness_component)
                - active_delay_penalty
            )
            reliability_score = round(max(0.0, min(100.0, raw_score)), 2)

        suppliers.append(
            SupplierPerformanceItem(
                supplier_id=_resolve_supplier_id(items, supplier_name),
                supplier_name=supplier_name,
                total_shipments=total_count,
                delivered_shipments=delivered_count,
                delayed_shipments=delayed_count,
                on_time_rate=on_time_rate,
                average_delay_days=avg_delay_days,
                reliability_score=reliability_score,
            )
        )

    suppliers.sort(
        key=lambda s: (
            -(s.reliability_score if s.reliability_score is not None else -1.0),
            -s.total_shipments,
            s.supplier_name,
        )
    )

    return SupplierPerformanceResponse(
        total_suppliers=len(suppliers),
        reliability_methodology=RELIABILITY_METHODOLOGY,
        suppliers=suppliers,
    )


def _find_optional_shipment(db: Session, identifier: str) -> Optional[Shipment]:
    cleaned = identifier.strip()
    shipment: Optional[Shipment] = None
    if cleaned.isdigit():
        shipment = db.query(Shipment).filter(Shipment.id == int(cleaned)).first()
    if shipment is None:
        shipment = (
            db.query(Shipment)
            .filter(func.upper(Shipment.shipment_id) == cleaned.upper())
            .first()
        )
    return shipment


def run_and_persist_prediction(
    db: Session, payload: AIPredictDelayRequest
) -> tuple[AIPredictDelayResponse, Optional[Shipment]]:
    """Invoke Member 4's ML adapter and persist prediction if linked to an existing shipment."""
    associated_shipment: Optional[Shipment] = None
    if payload.shipment_id:
        associated_shipment = _find_optional_shipment(db, payload.shipment_id)

    shipment_data: dict[str, Any] = {
        "supplier_id": payload.supplier_id,
        "distance_km": payload.distance_km,
        "weather": payload.weather,
        "traffic": payload.traffic,
        "transport_mode": payload.transport_mode,
        "shipment_id": (
            associated_shipment.shipment_id
            if associated_shipment is not None
            else payload.shipment_id
        ),
    }

    if associated_shipment is not None:
        shipment_data.update(
            {
                "product_name": associated_shipment.product_name,
                "supplier": associated_shipment.supplier,
                "origin": associated_shipment.origin,
                "destination": associated_shipment.destination,
                "quantity": associated_shipment.quantity,
                "dispatch_date": associated_shipment.dispatch_date.isoformat(),
                "expected_delivery": associated_shipment.expected_delivery.isoformat(),
                "status": associated_shipment.status,
                "status_code": associated_shipment.status_code,
            }
        )

    prediction = ml_predict_delay(shipment_data)

    if associated_shipment is not None:
        now = datetime.now(timezone.utc)
        associated_shipment.supplier_id = payload.supplier_id
        associated_shipment.distance_km = payload.distance_km
        associated_shipment.weather = payload.weather
        associated_shipment.traffic = payload.traffic
        associated_shipment.transport_mode = payload.transport_mode
        associated_shipment.delay_probability = float(prediction["delay_probability"])
        associated_shipment.risk_level = str(prediction["risk_level"])
        associated_shipment.predicted_delay_days = float(prediction["predicted_delay_days"])
        associated_shipment.prediction_timestamp = now
        associated_shipment.updated_at = now
        db.commit()
        db.refresh(associated_shipment)

    response = AIPredictDelayResponse(
        shipment_id=prediction.get("shipment_id"),
        delay_probability=prediction["delay_probability"],
        risk_level=prediction["risk_level"],
        predicted_delay_days=prediction["predicted_delay_days"],
    )
    return response, associated_shipment


def get_high_risk_shipments(db: Session) -> HighRiskShipmentsResponse:
    """Return active shipments with valid HIGH-risk predictions sorted descending."""
    candidates = (
        db.query(Shipment)
        .filter(
            Shipment.status.in_(ACTIVE_STATUSES),
            Shipment.delay_probability.is_not(None),
        )
        .order_by(Shipment.delay_probability.desc(), Shipment.updated_at.desc())
        .all()
    )

    high_risk = [s for s in candidates if _is_valid_high_risk(s)]
    high_risk.sort(key=lambda s: float(s.delay_probability or 0.0), reverse=True)

    items = [
        HighRiskShipmentItem(
            shipment_id=s.shipment_id,
            product_name=s.product_name,
            supplier=s.supplier,
            supplier_id=s.supplier_id or SUPPLIER_ID_MAP.get(s.supplier),
            origin=s.origin,
            destination=s.destination,
            status=s.status,
            status_code=s.status_code,
            expected_delivery=s.expected_delivery,
            delay_probability=float(s.delay_probability),
            risk_level=s.risk_level or "HIGH",
            predicted_delay_days=(
                int(s.predicted_delay_days)
                if s.predicted_delay_days is not None
                and float(s.predicted_delay_days).is_integer()
                else s.predicted_delay_days
            ),
            prediction_timestamp=s.prediction_timestamp,
            weather=s.weather,
            traffic=s.traffic,
            transport_mode=s.transport_mode,
            distance_km=s.distance_km,
        )
        for s in high_risk
    ]

    return HighRiskShipmentsResponse(
        threshold_low_max=RISK_LOW_MAX,
        threshold_medium_max=RISK_MEDIUM_MAX,
        threshold_high_min=RISK_HIGH_MIN,
        count=len(items),
        items=items,
    )
