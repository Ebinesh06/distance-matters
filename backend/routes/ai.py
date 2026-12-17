from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from schemas import AIPredictDelayRequest
from services import ai_service
from services.ml_service import MLServiceUnavailableError

router = APIRouter(prefix="/ai", tags=["AI integration"])

@router.get("/analytics")
def analytics(db: Session = Depends(get_db)):
    return ai_service.get_ai_analytics(db)

@router.get("/supplier-performance")
def supplier_performance(db: Session = Depends(get_db)):
    return ai_service.get_supplier_performance(db)

@router.get("/high-risk-shipments")
def high_risk(db: Session = Depends(get_db)):
    return ai_service.get_high_risk_shipments(db)

@router.post("/predict-delay")
def predict_delay(payload: AIPredictDelayRequest, db: Session = Depends(get_db)):
    try:
        result, _ = ai_service.run_and_persist_prediction(db, payload)
        return result
    except MLServiceUnavailableError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
