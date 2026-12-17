"""Modular ML prediction adapter for Member 4 (Delay prediction service integration)."""

from __future__ import annotations

import logging
from datetime import datetime
from typing import Any, Callable, Optional

import httpx

import config
from models import Shipment
from schemas import MLPredictionResponse

logger = logging.getLogger(__name__)

# Proposed risk thresholds (Member 4 can override by returning explicit risk_level)
RISK_LOW_MAX = 0.30
RISK_MEDIUM_MAX = 0.70
RISK_HIGH_MIN = 0.70
VALID_RISK_LEVELS = {"LOW", "MEDIUM", "HIGH"}


class MLServiceUnavailableError(RuntimeError):
    """Raised when Member 4's trained ML model or inference endpoint is unavailable."""


# Optional in-process model predictor hook for Member 4
_local_predictor: Optional[Callable[[dict[str, Any]], dict[str, Any]]] = None


def register_model_predictor(
    predictor: Optional[Callable[[dict[str, Any]], dict[str, Any]]],
) -> None:
    """Register (or clear) an in-process Python ML predictor callable from Member 4."""
    global _local_predictor
    _local_predictor = predictor


def classify_risk_level(delay_probability: float) -> str:
    """Classify delay probability into LOW / MEDIUM / HIGH using standard thresholds."""
    if delay_probability < RISK_LOW_MAX:
        return "LOW"
    if delay_probability < RISK_HIGH_MIN:
        return "MEDIUM"
    return "HIGH"


def _normalize_prediction_output(
    raw: dict[str, Any], shipment_id: Optional[str] = None
) -> dict[str, Any]:
    """Validate and normalize prediction output from Member 4's model."""
    if "delay_probability" not in raw or raw["delay_probability"] is None:
        raise MLServiceUnavailableError(
            "ML model response missing required 'delay_probability' field."
        )

    prob = float(raw["delay_probability"])
    if prob < 0.0 or prob > 1.0:
        raise ValueError(f"delay_probability must be between 0 and 1; received {prob}.")
    prob = round(prob, 4)

    raw_risk = raw.get("risk_level")
    if isinstance(raw_risk, str) and raw_risk.strip().upper() in VALID_RISK_LEVELS:
        risk_level = raw_risk.strip().upper()
    else:
        risk_level = classify_risk_level(prob)

    raw_days = raw.get("predicted_delay_days", 0)
    days_float = float(raw_days) if raw_days is not None else 0.0
    if days_float < 0:
        days_float = 0.0
    predicted_delay_days: int | float = (
        int(days_float) if days_float.is_integer() else round(days_float, 2)
    )

    resolved_shipment_id = shipment_id
    if resolved_shipment_id is None and isinstance(raw.get("shipment_id"), str):
        cleaned = raw["shipment_id"].strip().upper()
        if cleaned:
            resolved_shipment_id = cleaned

    return {
        "shipment_id": resolved_shipment_id,
        "delay_probability": prob,
        "risk_level": risk_level,
        "predicted_delay_days": predicted_delay_days,
    }


def predict_delay(shipment_data: dict[str, Any]) -> dict[str, Any]:
    """Clean Member 4 integration hook: predict_delay(shipment_data: dict) -> dict.

    Member 4 can integrate in either of two ways without editing routes/main:
    1. Call `register_model_predictor(fn)` with a Python function accepting `shipment_data`
       and returning `{"delay_probability": float, "risk_level": str, "predicted_delay_days": int|float}`.
    2. Run an HTTP ML service and set `ML_ENABLED=true` and `ML_SERVICE_URL` in `.env`
       exposing `POST {ML_SERVICE_URL}/predict`.

    Raises MLServiceUnavailableError when no trained ML model/service is connected.
    """


def predict_inventory_shortage(payload: dict[str, Any]) -> dict[str, Any]:
    """Call Member 4 inventory predictor through registered hook or /predict-shortage."""
    predictor = _local_inventory_predictor
    if predictor is not None:
        try:
            return _validate_inventory_prediction(predictor(payload), payload["product_id"])
        except Exception as exc:
            raise MLServiceUnavailableError(f"Inventory prediction unavailable: {exc}") from exc
    if not config.ML_ENABLED or not config.ML_SERVICE_URL:
        raise MLServiceUnavailableError("Member 4 inventory prediction model is not connected.")
    try:
        with httpx.Client(timeout=config.ML_TIMEOUT_SECONDS) as client:
            response = client.post(f"{config.ML_SERVICE_URL}/predict-shortage", json=payload)
            response.raise_for_status()
            return _validate_inventory_prediction(response.json(), payload["product_id"])
    except Exception as exc:
        raise MLServiceUnavailableError(f"Member 4 inventory prediction service unavailable: {exc}") from exc


_local_inventory_predictor: Optional[Callable[[dict[str, Any]], dict[str, Any]]] = None


def register_inventory_predictor(predictor: Optional[Callable[[dict[str, Any]], dict[str, Any]]]) -> None:
    global _local_inventory_predictor
    _local_inventory_predictor = predictor


def _validate_inventory_prediction(raw: dict[str, Any], product_id: str) -> dict[str, Any]:
    required = ("predicted_daily_demand", "shortage_probability", "risk_level", "recommended_reorder_quantity")
    if not isinstance(raw, dict) or any(k not in raw for k in required):
        raise MLServiceUnavailableError("Inventory model response is missing required prediction fields.")
    result = dict(raw)
    result["product_id"] = product_id
    if not 0 <= float(result["shortage_probability"]) <= 1 or float(result["recommended_reorder_quantity"]) < 0:
        raise MLServiceUnavailableError("Inventory model returned out-of-range values.")
    return result
    requested_shipment_id = shipment_data.get("shipment_id")

    if _local_predictor is not None:
        try:
            raw = _local_predictor(shipment_data)
        except MLServiceUnavailableError:
            raise
        except Exception as exc:
            logger.warning("Registered local ML predictor failed: %s", exc)
            raise MLServiceUnavailableError(
                f"Member 4 local ML predictor failed: {exc}"
            ) from exc
        return _normalize_prediction_output(raw, shipment_id=requested_shipment_id)

    if config.ML_ENABLED and config.ML_SERVICE_URL:
        endpoint = f"{config.ML_SERVICE_URL.rstrip('/')}/predict"
        try:
            with httpx.Client(timeout=config.ML_TIMEOUT_SECONDS) as client:
                response = client.post(endpoint, json=shipment_data)
                response.raise_for_status()
                raw = response.json()
        except Exception as exc:
            logger.warning("External ML service call failed (%s): %s", endpoint, exc)
            raise MLServiceUnavailableError(
                f"Member 4 ML inference service at '{endpoint}' is unreachable or errored: {exc}"
            ) from exc
        return _normalize_prediction_output(raw, shipment_id=requested_shipment_id)

    raise MLServiceUnavailableError(
        "Member 4's trained ML delay prediction model is not yet connected. "
        "Set ML_ENABLED=true and ML_SERVICE_URL in .env, or register a predictor via "
        "services.ml_service.register_model_predictor()."
    )


class MLPredictionAdapter:
    """Adapter bridging KiranaMate shipment records with Member 4's ML service.

    Until Member 4's ML inference service is deployed and configured, this adapter
    explicitly returns `status="unavailable"` and `available=False` without
    fabricating any predictions.
    """

    adapter_name = "http_ml_service"

    def __init__(self) -> None:
        self.enabled = config.ML_ENABLED
        self.service_url = config.ML_SERVICE_URL
        self.timeout = config.ML_TIMEOUT_SECONDS

    def is_configured(self) -> bool:
        return bool(_local_predictor is not None or (self.enabled and self.service_url))

    def status_summary(self) -> dict[str, Any]:
        return {
            "adapter": self.adapter_name,
            "enabled": self.enabled or (_local_predictor is not None),
            "configured": self.is_configured(),
            "status": "ready" if self.is_configured() else "unavailable",
            "service_url": self.service_url or None,
        }

    def build_feature_payload(self, shipment: Shipment) -> dict[str, Any]:
        """Standard JSON payload sent to Member 4's /predict endpoint."""
        return {
            "shipment_id": shipment.shipment_id,
            "supplier_id": shipment.supplier_id,
            "product_name": shipment.product_name,
            "supplier": shipment.supplier,
            "origin": shipment.origin,
            "destination": shipment.destination,
            "quantity": shipment.quantity,
            "distance_km": shipment.distance_km,
            "weather": shipment.weather,
            "traffic": shipment.traffic,
            "transport_mode": shipment.transport_mode,
            "dispatch_date": shipment.dispatch_date.isoformat(),
            "expected_delivery": shipment.expected_delivery.isoformat(),
            "status": shipment.status,
            "status_code": shipment.status_code,
        }

    def _unavailable_response(
        self,
        shipment: Shipment,
        message: str,
        details: dict[str, Any] | None = None,
    ) -> MLPredictionResponse:
        return MLPredictionResponse(
            shipment_id=shipment.shipment_id,
            available=False,
            status="unavailable",
            message=message,
            adapter=self.adapter_name,
            delay_risk=None,
            delay_probability=None,
            predicted_delivery=None,
            confidence=None,
            model_version=None,
            factors=None,
            details=details
            or {
                "owner": "Member 4 (ML)",
                "required_env": [
                    "ML_ENABLED=true",
                    "ML_SERVICE_URL=http://localhost:8001",
                ],
                "expected_endpoint": "POST {ML_SERVICE_URL}/predict",
                "request_payload_preview": self.build_feature_payload(shipment),
            },
        )

    async def predict_delay(self, shipment: Shipment) -> MLPredictionResponse:
        """Query Member 4's ML prediction API for shipment delay estimation."""
        if _local_predictor is not None:
            try:
                result = predict_delay(self.build_feature_payload(shipment))
                return MLPredictionResponse(
                    shipment_id=shipment.shipment_id,
                    available=True,
                    status="available",
                    message="ML prediction retrieved successfully.",
                    adapter="local_ml_predictor",
                    delay_risk=result["risk_level"],
                    delay_probability=result["delay_probability"],
                    predicted_delivery=None,
                    confidence=None,
                    model_version=None,
                    factors=None,
                    details={"predicted_delay_days": result["predicted_delay_days"]},
                )
            except Exception as exc:
                return self._unavailable_response(
                    shipment,
                    f"ML delay prediction is unavailable: {exc}",
                )

        if not self.enabled:
            return self._unavailable_response(
                shipment,
                "ML delay prediction is unavailable because the ML service is not yet enabled/connected.",
            )

        if not self.service_url:
            return self._unavailable_response(
                shipment,
                "ML delay prediction is unavailable: ML_SERVICE_URL is not configured.",
            )

        payload = self.build_feature_payload(shipment)
        endpoint = f"{self.service_url}/predict"

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                response = await client.post(endpoint, json=payload)
                response.raise_for_status()
                data = response.json()

            predicted_delivery_raw = data.get("predicted_delivery")
            predicted_delivery = (
                datetime.fromisoformat(predicted_delivery_raw.replace("Z", "+00:00"))
                if isinstance(predicted_delivery_raw, str)
                else None
            )

            return MLPredictionResponse(
                shipment_id=shipment.shipment_id,
                available=True,
                status="available",
                message="ML prediction retrieved successfully.",
                adapter=self.adapter_name,
                delay_risk=data.get("delay_risk") or data.get("risk_level"),
                delay_probability=data.get("delay_probability"),
                predicted_delivery=predicted_delivery,
                confidence=data.get("confidence"),
                model_version=data.get("model_version"),
                factors=data.get("factors"),
                details=data.get("details"),
            )
        except Exception as exc:
            logger.warning("ML prediction request failed for %s: %s", shipment.shipment_id, exc)
            return self._unavailable_response(
                shipment,
                f"ML delay prediction is unavailable: {exc}",
            )


ml_adapter = MLPredictionAdapter()
