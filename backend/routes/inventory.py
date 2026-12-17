from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from schemas import InventoryCreate, StockUpdate, ShipmentInventoryMapping, InventoryPredictionRequest
from services import inventory_service
from services.ml_service import predict_inventory_shortage, MLServiceUnavailableError
from models import InventoryPrediction
from websocket_manager import ws_manager
from datetime import datetime, timezone

router=APIRouter(prefix='/api/inventory',tags=['Inventory'])
@router.get('')
def listing(db:Session=Depends(get_db)): return inventory_service.list_items(db)
@router.post('',status_code=201)
async def create(payload:InventoryCreate,db:Session=Depends(get_db)):
 item=inventory_service.create_item(db,payload); await ws_manager.broadcast('inventory_updated',{'item':item.__dict__}); return item
@router.get('/analytics')
def stats(db:Session=Depends(get_db)): return inventory_service.analytics(db)
@router.get('/shortages')
def shortage_list(db:Session=Depends(get_db)): return inventory_service.shortages(db)
@router.get('/{item_id}')
def detail(item_id:int,db:Session=Depends(get_db)): return inventory_service.get_item(db,item_id)
@router.patch('/{item_id}/stock')
async def stock(item_id:int,payload:StockUpdate,db:Session=Depends(get_db)):
 item,m=inventory_service.update_stock(db,item_id,payload)
 await ws_manager.broadcast('inventory_updated',{'product_id':item.product_id,'movement_type':m.movement_type,'quantity':m.quantity,'current_stock':item.current_stock})
 return item
@router.get('/{item_id}/history')
def movements(item_id:int,db:Session=Depends(get_db)): return inventory_service.history(db,item_id)
@router.post('/{item_id}/shipment-mapping',status_code=201)
def mapping(item_id:int,payload:ShipmentInventoryMapping,db:Session=Depends(get_db)): return inventory_service.map_shipment(db,item_id,payload)

ai_router=APIRouter(prefix='/ai',tags=['Inventory AI'])
@ai_router.post('/predict-shortage')
async def predict(payload:InventoryPredictionRequest,db:Session=Depends(get_db)):
 item=next((x for x in inventory_service.list_items(db) if x.product_id==payload.product_id),None)
 if item is None: raise HTTPException(404,'Inventory product not found')
 features={'product_id':item.product_id,'current_stock':item.current_stock,'historical_consumption':payload.historical_consumption,'incoming_stock':item.incoming_stock,'supplier_lead_time':item.supplier_lead_time,'safety_stock':item.safety_stock,'prediction_horizon_days':payload.prediction_horizon_days}
 try: result=predict_inventory_shortage(features)
 except MLServiceUnavailableError as exc: raise HTTPException(503,str(exc)) from exc
 row=InventoryPrediction(inventory_item_id=item.id,predicted_daily_demand=result['predicted_daily_demand'],predicted_stockout_date=result.get('predicted_stockout_date'),days_until_stockout=result.get('days_until_stockout'),shortage_probability=result['shortage_probability'],risk_level=result['risk_level'],recommended_reorder_quantity=result['recommended_reorder_quantity'],reason='Model generated restock recommendation')
 db.add(row); db.commit(); db.refresh(row)
 result['timestamp']=row.timestamp.isoformat()
 await ws_manager.broadcast('restock_recommendation',{'product_id':item.product_id,**result})
 return result
@ai_router.get('/restock-recommendations')
def recommendations(db:Session=Depends(get_db)):
 rows=db.query(InventoryPrediction).order_by(InventoryPrediction.timestamp.desc()).all()
 return {'count':len(rows),'items':[{'product_name':db.get(__import__('models').InventoryItem,r.inventory_item_id).product_name,'product_id':db.get(__import__('models').InventoryItem,r.inventory_item_id).product_id,'current_stock':db.get(__import__('models').InventoryItem,r.inventory_item_id).current_stock,'recommended_reorder_quantity':r.recommended_reorder_quantity,'risk_level':r.risk_level,'reason':r.reason,'timestamp':r.timestamp} for r in rows]}
