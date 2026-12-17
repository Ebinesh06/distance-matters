from datetime import datetime, timezone
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from models import InventoryItem, StockMovement, ShipmentInventoryLink
from schemas import InventoryCreate, StockUpdate, ShipmentInventoryMapping

def list_items(db: Session): return db.query(InventoryItem).order_by(InventoryItem.id).all()
def get_item(db: Session, item_id: int):
    item=db.get(InventoryItem,item_id)
    if item is None: raise HTTPException(404, 'Inventory item not found')
    return item

def get_item_by_product_id(db: Session, product_id: str):
    item=db.query(InventoryItem).filter_by(product_id=product_id).first()
    if item is None: raise HTTPException(404, 'Inventory item not found')
    return item

def create_item(db: Session, payload: InventoryCreate):
    item=InventoryItem(**payload.model_dump()); db.add(item)
    try: db.commit()
    except IntegrityError: db.rollback(); raise HTTPException(409,'Product ID or SKU already exists')
    db.refresh(item); return item

def update_stock(db: Session, item_id: int, payload: StockUpdate):
    item=get_item(db,item_id); qty=payload.quantity
    if payload.movement_type == 'CONSUMPTION' and qty > item.current_stock: raise HTTPException(422,'Consumption exceeds current stock')
    if payload.movement_type == 'CONSUMPTION': item.current_stock -= qty
    else: item.current_stock += qty; item.incoming_stock=max(0,item.incoming_stock-qty)
    movement=StockMovement(inventory_item_id=item.id,movement_type=payload.movement_type,quantity=qty,reason=payload.reason)
    db.add(movement); item.updated_at=datetime.now(timezone.utc); db.commit(); db.refresh(item); db.refresh(movement)
    return item,movement

def history(db: Session,item_id:int): get_item(db,item_id); return db.query(StockMovement).filter_by(inventory_item_id=item_id).order_by(StockMovement.timestamp.desc()).all()

def map_shipment(db:Session,item_id:int,payload:ShipmentInventoryMapping):
    from services.shipment_service import get_shipment_by_identifier
    get_item(db,item_id); shipment=get_shipment_by_identifier(db,payload.shipment_id)
    link=ShipmentInventoryLink(shipment_id=shipment.shipment_id,inventory_item_id=item_id,quantity=payload.quantity)
    db.add(link)
    try: db.commit()
    except IntegrityError: db.rollback(); raise HTTPException(409,'Shipment already mapped to inventory')
    return link

def receive_delivered_shipment(db:Session,shipment_id:str):
    link=db.query(ShipmentInventoryLink).filter_by(shipment_id=shipment_id).first()
    if link is None or db.query(StockMovement).filter_by(source_shipment_id=shipment_id).first(): return None
    item=get_item(db,link.inventory_item_id); item.current_stock += link.quantity
    item.incoming_stock=max(0,item.incoming_stock-link.quantity); item.updated_at=datetime.now(timezone.utc)
    db.add(StockMovement(inventory_item_id=item.id,movement_type='INCOMING',quantity=link.quantity,reason='Delivered shipment',source_shipment_id=shipment_id))
    db.commit(); return {'product_id':item.product_id,'shipment_id':shipment_id,'current_stock':item.current_stock,'quantity_received':link.quantity}

def analytics(db:Session):
    items=list_items(db); return {'item_count':len(items),'total_current_stock':sum(i.current_stock for i in items),'total_incoming_stock':sum(i.incoming_stock for i in items),'low_stock_count':sum(i.current_stock<=i.minimum_stock_level for i in items)}
def shortages(db:Session):
    return {'type':'database_low_stock_alerts','count':sum(i.current_stock<=i.minimum_stock_level for i in list_items(db)),'items':[i for i in list_items(db) if i.current_stock<=i.minimum_stock_level]}
