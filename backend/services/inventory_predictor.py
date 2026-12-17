"""Transparent statistical inventory shortage & restock forecasting service.

This module implements a statistical demand-forecasting and probabilistic stockout
predictor (EWMA + trend + Normal lead-time demand distribution). It is NOT a
pre-trained machine learning model trained on an external historical dataset.
"""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from typing import Any


def _normal_survival(x: float, mean: float, std_dev: float) -> float:
    """Return P(X > x) for X ~ Normal(mean, std_dev^2), clamped to [0, 1]."""
    if std_dev <= 1e-9:
        return 1.0 if mean > x else 0.0
    z = (x - mean) / (std_dev * math.sqrt(2.0))
    prob = 0.5 * math.erfc(z)
    return max(0.0, min(1.0, prob))


def _ewma_and_std(history: list[float], alpha: float = 0.35) -> tuple[float, float]:
    """Compute exponentially weighted daily demand forecast and sample std dev."""
    values = [max(0.0, float(v)) for v in history if v is not None]
    if not values or sum(values) <= 0:
        raise ValueError(
            "Insufficient non-zero historical consumption data to compute a statistical forecast."
        )

    ewma = values[0]
    for val in values[1:]:
        ewma = alpha * val + (1.0 - alpha) * ewma

    # Add gentle bounded linear trend adjustment when >= 3 points exist
    trend_adj = 0.0
    n = len(values)
    if n >= 3:
        x_mean = (n - 1) / 2.0
        y_mean = sum(values) / n
        denom = sum((i - x_mean) ** 2 for i in range(n))
        if denom > 0:
            slope = sum((i - x_mean) * (values[i] - y_mean) for i in range(n)) / denom
            trend_adj = max(-0.25 * ewma, min(0.25 * ewma, slope * 0.5))

    predicted_daily = max(0.01, ewma + trend_adj)

    if n >= 2:
        mean = sum(values) / n
        variance = sum((v - mean) ** 2 for v in values) / (n - 1)
        std_dev = math.sqrt(max(0.0, variance))
        # Ensure small non-zero uncertainty floor when historical variance is tiny
        std_dev = max(std_dev, 0.1 * predicted_daily)
    else:
        std_dev = 0.2 * predicted_daily

    return round(predicted_daily, 3), round(std_dev, 3)


def statistical_inventory_shortage_predictor(features: dict[str, Any]) -> dict[str, Any]:
    """Compute shortage probability, stockout horizon, and reorder quantity.

    Expected input keys (matching backend/routes/inventory.py):
      - product_id: str
      - current_stock: float
      - historical_consumption: list[float]
      - incoming_stock: float
      - supplier_lead_time: int (days)
      - safety_stock: float
      - prediction_horizon_days: int (days)
    """
    product_id = str(features["product_id"])
    current_stock = max(0.0, float(features.get("current_stock", 0.0)))
    incoming_stock = max(0.0, float(features.get("incoming_stock", 0.0)))
    lead_time = max(0, int(features.get("supplier_lead_time", 0) or 0))
    safety_stock = max(0.0, float(features.get("safety_stock", 0.0)))
    horizon_days = max(1, int(features.get("prediction_horizon_days", 30) or 30))
    history = list(features.get("historical_consumption") or [])

    daily_demand, daily_std = _ewma_and_std(history)

    # Simulate day-by-day stock depletion including incoming_stock arriving after lead_time
    arrival_day = lead_time if lead_time > 0 else 0
    stock = current_stock + (incoming_stock if arrival_day == 0 else 0.0)
    days_until_stockout: float | None = None

    if stock <= 0:
        days_until_stockout = 0.0
    else:
        sim_days = max(horizon_days, lead_time + 1)
        for day in range(1, sim_days + 1):
            if day == arrival_day and arrival_day > 0:
                stock += incoming_stock
            if stock - daily_demand <= 0:
                fraction = max(0.0, min(1.0, stock / daily_demand))
                days_until_stockout = round((day - 1) + fraction, 2)
                stock = 0.0
                break
            stock -= daily_demand

        if days_until_stockout is None:
            # Estimate total runway beyond the simulation window
            remaining_after_sim = max(0.0, stock)
            days_until_stockout = round(sim_days + (remaining_after_sim / daily_demand), 2)

    now = datetime.now(timezone.utc)
    predicted_stockout_date = (
        now + timedelta(days=days_until_stockout)
        if days_until_stockout is not None
        else None
    )

    # Evaluate shortage risk both during lead time (before incoming arrives) and across horizon
    lead_window = max(1, lead_time)
    lead_demand_mean = daily_demand * lead_window
    lead_demand_std = daily_std * math.sqrt(lead_window)
    lead_buffer = current_stock - safety_stock
    prob_lead = _normal_survival(lead_buffer, lead_demand_mean, lead_demand_std)

    horizon_demand_mean = daily_demand * horizon_days
    horizon_demand_std = daily_std * math.sqrt(horizon_days)
    total_buffer = (current_stock + incoming_stock) - safety_stock
    prob_horizon = _normal_survival(total_buffer, horizon_demand_mean, horizon_demand_std)

    shortage_probability = round(max(prob_lead, prob_horizon), 4)
    if current_stock <= 0 and incoming_stock <= 0:
        shortage_probability = 1.0

    if current_stock <= 0 or shortage_probability >= 0.85:
        risk_level = "CRITICAL"
    elif shortage_probability >= 0.65:
        risk_level = "HIGH"
    elif shortage_probability >= 0.35:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    # Reorder quantity: cover lead time + horizon demand + 95% service buffer + safety stock
    z_service = 1.65
    cycle_days = lead_time + horizon_days
    cycle_std = daily_std * math.sqrt(max(1, cycle_days))
    target_stock = (daily_demand * cycle_days) + (z_service * cycle_std) + safety_stock
    net_available = current_stock + incoming_stock
    recommended_reorder = round(max(0.0, target_stock - net_available), 2)

    return {
        "product_id": product_id,
        "predicted_daily_demand": daily_demand,
        "predicted_stockout_date": predicted_stockout_date,
        "days_until_stockout": days_until_stockout,
        "shortage_probability": shortage_probability,
        "risk_level": risk_level,
        "recommended_reorder_quantity": recommended_reorder,
        "forecast_method": "Statistical EWMA + Normal Lead-Time Demand Distribution",
        "sample_size": len(history),
        "demand_std_dev": daily_std,
    }
