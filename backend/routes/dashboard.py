"""Dashboard analytics API routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from schemas import DashboardStatsResponse
from services import shipment_service

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get(
    "/stats",
    response_model=DashboardStatsResponse,
    summary="Get real-time shipment dashboard statistics",
)
def get_dashboard_stats(db: Session = Depends(get_db)) -> DashboardStatsResponse:
    """Return aggregated counts, status breakdown, on-time rate, and recent tracking events."""
    return shipment_service.get_dashboard_stats(db)
