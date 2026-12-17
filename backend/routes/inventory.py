from datetime import datetime
import logging
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import InventoryItem, InventoryPrediction, StockMovement
from schemas import (
    InventoryCreate,
    InventoryPredictionRequest,
    ShipmentInventoryMapping,
    StockUpdate,
)
from services import inventory_service
from services.blockchain_app_service import sync_inventory_event
from services.ml_service import MLServiceUnavailableError, predict_inventory_shortage
from websocket_manager import ws_manager

router = APIRouter(prefix="/api/inventory", tags=["Inventory"])
logger = logging.getLogger(__name__)


def _serialize_inventory_item(item: InventoryItem) -> dict[str, Any]:
    return {
        "id": item.id,
        "product_id": item.product_id,
        "product_name": item.product_name,
        "sku": item.sku,
        "current_stock": item.current_stock,
        "unit": item.unit,
        "warehouse": item.warehouse,
        "minimum_stock_level": item.minimum_stock_level,
        "safety_stock": item.safety_stock,
        "supplier_id": item.supplier_id,
        "supplier_lead_time": item.supplier_lead_time,
        "incoming_stock": item.incoming_stock,
        "updated_at": item.updated_at.isoformat() if item.updated_at else None,
    }


def _serialize_inventory_alert(item: InventoryItem) -> dict[str, Any]:
    alert_type = "STOCKOUT" if item.current_stock <= 0 else "LOW_STOCK"
    return {
        "product_id": item.product_id,
        "product_name": item.product_name,
        "alert_type": alert_type,
        "severity": "CRITICAL" if alert_type == "STOCKOUT" else "WARNING",
        "current_stock": item.current_stock,
        "minimum_stock_level": item.minimum_stock_level,
        "unit": item.unit,
        "supplier_id": item.supplier_id,
    }


@router.get("")
def listing(db: Session = Depends(get_db)):
    return inventory_service.list_items(db)


@router.post("", status_code=201)
async def create(payload: InventoryCreate, db: Session = Depends(get_db)):
    item = inventory_service.create_item(db, payload)
    try:
        sync_inventory_event(
            db,
            event_type="STOCK_IN" if item.current_stock > 0 else "STOCKOUT_PREDICTED",
            item=item,
            quantity=item.current_stock,
            reason="Initial inventory item created",
        )
    except Exception as exc:
        logger.exception("Failed to enqueue inventory creation blockchain sync: %s", exc)
    await ws_manager.broadcast(
        "inventory_updated", {"item": _serialize_inventory_item(item)}
    )
    if item.current_stock <= item.minimum_stock_level:
        await ws_manager.broadcast(
            "inventory_alert",
            _serialize_inventory_alert(item),
        )
    return item


@router.get("/analytics")
def stats(db: Session = Depends(get_db)):
    return inventory_service.analytics(db)


@router.get("/shortages")
def shortage_list(db: Session = Depends(get_db)):
    return inventory_service.shortages(db)


@router.get("/{item_id}")
def detail(item_id: int, db: Session = Depends(get_db)):
    return inventory_service.get_item(db, item_id)


@router.patch("/{item_id}/stock")
async def stock(item_id: int, payload: StockUpdate, db: Session = Depends(get_db)):
    item, m = inventory_service.update_stock(db, item_id, payload)
    try:
        sync_inventory_event(
            db,
            event_type="STOCK_IN" if m.movement_type == "INCOMING" else "STOCK_CONSUMED",
            item=item,
            quantity=m.quantity,
            reason=m.reason,
        )
        if item.current_stock <= item.minimum_stock_level:
            sync_inventory_event(
                db,
                event_type="STOCKOUT_PREDICTED",
                item=item,
                quantity=item.current_stock,
                reason="Inventory threshold alert",
            )
    except Exception as exc:
        logger.exception("Failed to enqueue inventory movement blockchain sync: %s", exc)
    await ws_manager.broadcast(
        "inventory_updated",
        {
            "product_id": item.product_id,
            "movement_type": m.movement_type,
            "quantity": m.quantity,
            "current_stock": item.current_stock,
            "incoming_stock": item.incoming_stock,
        },
    )
    if item.current_stock <= item.minimum_stock_level:
        await ws_manager.broadcast(
            "inventory_alert",
            _serialize_inventory_alert(item),
        )
    return item


@router.get("/{item_id}/history")
def movements(item_id: int, db: Session = Depends(get_db)):
    return inventory_service.history(db, item_id)


@router.post("/{item_id}/shipment-mapping", status_code=201)
def mapping(
    item_id: int, payload: ShipmentInventoryMapping, db: Session = Depends(get_db)
):
    return inventory_service.map_shipment(db, item_id, payload)


ai_router = APIRouter(prefix="/ai", tags=["Inventory AI"])


@ai_router.post("/predict-shortage")
async def predict(
    payload: InventoryPredictionRequest, db: Session = Depends(get_db)
):
    item = next(
        (x for x in inventory_service.list_items(db) if x.product_id == payload.product_id),
        None,
    )
    if item is None:
        raise HTTPException(404, "Inventory product not found")

    historical_consumption = list(payload.historical_consumption or [])
    if not historical_consumption:
        consumption_rows = (
            db.query(StockMovement)
            .filter(
                StockMovement.inventory_item_id == item.id,
                StockMovement.movement_type == "CONSUMPTION",
            )
            .order_by(StockMovement.timestamp.asc(), StockMovement.id.asc())
            .all()
        )
        historical_consumption = [float(r.quantity) for r in consumption_rows]

    features = {
        "product_id": item.product_id,
        "current_stock": item.current_stock,
        "historical_consumption": historical_consumption,
        "incoming_stock": item.incoming_stock,
        "supplier_lead_time": item.supplier_lead_time,
        "safety_stock": item.safety_stock,
        "prediction_horizon_days": payload.prediction_horizon_days,
    }
    try:
        result = predict_inventory_shortage(features)
    except MLServiceUnavailableError as exc:
        raise HTTPException(503, str(exc)) from exc

    raw_stockout = result.get("predicted_stockout_date")
    if isinstance(raw_stockout, str):
        stockout_dt = datetime.fromisoformat(raw_stockout.replace("Z", "+00:00"))
    else:
        stockout_dt = raw_stockout

    reason_text = str(
        result.get("forecast_method")
        or "Statistical EWMA + Normal lead-time demand forecast"
    )
    row = InventoryPrediction(
        inventory_item_id=item.id,
        predicted_daily_demand=result["predicted_daily_demand"],
        predicted_stockout_date=stockout_dt,
        days_until_stockout=result.get("days_until_stockout"),
        shortage_probability=result["shortage_probability"],
        risk_level=result["risk_level"],
        recommended_reorder_quantity=result["recommended_reorder_quantity"],
        reason=reason_text[:300],
    )
    db.add(row)
    db.commit()
    db.refresh(row)

    try:
        sync_inventory_event(
            db,
            event_type="RESTOCK_RECOMMENDED",
            item=item,
            quantity=result["recommended_reorder_quantity"],
            reason="Statistical shortage forecast",
            details={
                "shortage_probability": result["shortage_probability"],
                "risk_level": result["risk_level"],
                "predicted_daily_demand": result["predicted_daily_demand"],
                "days_until_stockout": result.get("days_until_stockout"),
            },
        )
    except Exception as exc:
        logger.exception("Failed to enqueue restock recommendation blockchain sync: %s", exc)

    result_out = dict(result)
    if isinstance(result_out.get("predicted_stockout_date"), datetime):
        result_out["predicted_stockout_date"] = result_out[
            "predicted_stockout_date"
        ].isoformat()
    result_out["timestamp"] = row.timestamp.isoformat()
    result_out["historical_consumption_used"] = historical_consumption

    await ws_manager.broadcast(
        "restock_recommendation", {"product_id": item.product_id, **result_out}
    )
    return result_out


@ai_router.get("/restock-recommendations")
def recommendations(db: Session = Depends(get_db)):
    rows = (
        db.query(InventoryPrediction)
        .order_by(InventoryPrediction.timestamp.desc(), InventoryPrediction.id.desc())
        .all()
    )
    items = []
    for r in rows:
        inv_item = db.get(InventoryItem, r.inventory_item_id)
        if inv_item is None:
            continue
        items.append(
            {
                "id": r.id,
                "product_name": inv_item.product_name,
                "product_id": inv_item.product_id,
                "unit": inv_item.unit,
                "supplier_id": inv_item.supplier_id,
                "current_stock": inv_item.current_stock,
                "incoming_stock": inv_item.incoming_stock,
                "minimum_stock_level": inv_item.minimum_stock_level,
                "safety_stock": inv_item.safety_stock,
                "predicted_daily_demand": r.predicted_daily_demand,
                "predicted_stockout_date": r.predicted_stockout_date,
                "days_until_stockout": r.days_until_stockout,
                "shortage_probability": r.shortage_probability,
                "recommended_reorder_quantity": r.recommended_reorder_quantity,
                "risk_level": r.risk_level,
                "reason": r.reason,
                "timestamp": r.timestamp,
            }
        )
    return {"count": len(items), "items": items}
