"""Supplier email-draft generation without automatic email sending."""

from __future__ import annotations

from urllib.parse import quote

from fastapi import APIRouter

from schemas import SupplierEmailDraftRequest, SupplierEmailDraftResponse

router = APIRouter(prefix="/api/suppliers", tags=["Suppliers"])


@router.post("/email-draft", response_model=SupplierEmailDraftResponse)
def create_email_draft(
    payload: SupplierEmailDraftRequest,
) -> SupplierEmailDraftResponse:
    alert_label = {
        "LOW_STOCK": "Low-stock replenishment request",
        "STOCKOUT": "Urgent stock-out replenishment request",
        "RESTOCK_RECOMMENDATION": "Restock recommendation",
    }[payload.alert_type]

    subject = (
        f"{alert_label}: {payload.product_name} ({payload.product_id})"
    )
    body = "\n".join(
        [
            f"Hello {payload.supplier_name} Team,",
            "",
            "We are preparing a replenishment order for the following inventory item:",
            f"- Product: {payload.product_name}",
            f"- Product ID / SKU: {payload.product_id}",
            f"- Alert: {alert_label}",
            f"- Current on-hand stock: {payload.current_stock} {payload.unit}",
            f"- Incoming stock: {payload.incoming_stock} {payload.unit}",
            f"- Minimum stock threshold: {payload.minimum_stock_level} {payload.unit}",
            (
                "- Recommended reorder quantity: "
                f"{payload.recommended_reorder_quantity} {payload.unit}"
            ),
            "",
            "Please confirm availability, unit pricing, and the earliest dispatch window.",
            "",
            "Regards,"
            "KiranaMate Supply Operations",
        ]
    )

    mailto_url = (
        f"mailto:{quote(payload.to_email)}"
        f"?subject={quote(subject)}"
        f"&body={quote(body)}"
    )
    return SupplierEmailDraftResponse(
        to=payload.to_email,
        subject=subject,
        body=body,
        mailto_url=mailto_url,
    )
