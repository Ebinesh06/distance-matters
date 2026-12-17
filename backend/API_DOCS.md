# KiranaMate Smart Shipment Tracker — API Documentation

Base URL: `http://localhost:8000`  
WebSocket URL: `ws://localhost:8000/ws/shipments`  
Interactive Swagger UI: `http://localhost:8000/docs`

---

## Status Enum Mapping (Shared with Member 3 Smart Contract)

| Status String | Blockchain Enum Code (`status_code`) |
| --- | --- |
| `CREATED` | `0` |
| `DISPATCHED` | `1` |
| `IN_TRANSIT` | `2` |
| `OUT_FOR_DELIVERY` | `3` |
| `DELIVERED` | `4` |
| `DELAYED` | `5` |
| `CANCELLED` | `6` |

> **Note:** For `{id}` path parameters, the backend accepts either `shipment_id` (e.g., `KM-1024`) or numeric primary key `id` (e.g., `4`).

---

## 1. Health Check

### `GET /health`

**Example Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "KiranaMate Smart Shipment Tracker API",
  "database": "connected",
  "websocket_connections": 1,
  "adapters": {
    "blockchain": {
      "adapter": "web3_smart_contract",
      "enabled": false,
      "configured": false,
      "status": "unavailable",
      "network": null
    },
    "ml": {
      "adapter": "http_ml_service",
      "enabled": false,
      "configured": false,
      "status": "unavailable",
      "service_url": null
    }
  },
  "timestamp": "2026-12-17T07:35:00Z"
}
```

---

## 2. List Shipments

### `GET /api/shipments`

Optional query parameters:
- `status` (`CREATED`, `DISPATCHED`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELAYED`, `CANCELLED`)
- `supplier` (partial match)
- `origin` (partial match)
- `destination` (partial match)
- `search` (matches `shipment_id`, `product_name`, `supplier`, `origin`, `destination`)
- `skip` (default `0`)
- `limit` (default `100`, max `500`)

**Example Request:**
`GET /api/shipments?status=IN_TRANSIT&limit=2`

**Example Response (`200 OK`):**
```json
{
  "total": 4,
  "items": [
    {
      "id": 4,
      "shipment_id": "KM-1024",
      "product_name": "Premium A4 Multipurpose Paper 80 GSM",
      "supplier": "ITC Paperboards and Specialty Papers",
      "origin": "Bhadrachalam, Telangana",
      "destination": "Hyderabad Banjara Wholesale, Telangana",
      "quantity": 600,
      "dispatch_date": "2026-12-16T09:00:00Z",
      "expected_delivery": "2026-12-18T15:00:00Z",
      "status": "IN_TRANSIT",
      "status_code": 2,
      "created_at": "2026-12-15T08:00:00Z",
      "updated_at": "2026-12-17T14:00:00Z"
    }
  ]
}
```

---

## 3. Create Shipment

### `POST /api/shipments`

**Example Request JSON:**
```json
{
  "shipment_id": "KM-1045",
  "product_name": "A4 Copier Paper 75 GSM",
  "supplier": "Bilt Graphic Paper Products",
  "origin": "Ballarpur, Maharashtra",
  "destination": "Pune Kirana Hub, Maharashtra",
  "quantity": 500,
  "dispatch_date": "2026-12-17T08:00:00Z",
  "expected_delivery": "2026-12-20T18:00:00Z",
  "status": "CREATED",
  "location": "Ballarpur Warehouse",
  "remarks": "Palletized and awaiting carrier pickup"
}
```

**Example Response (`201 Created`):**
```json
{
  "id": 21,
  "shipment_id": "KM-1045",
  "product_name": "A4 Copier Paper 75 GSM",
  "supplier": "Bilt Graphic Paper Products",
  "origin": "Ballarpur, Maharashtra",
  "destination": "Pune Kirana Hub, Maharashtra",
  "quantity": 500,
  "dispatch_date": "2026-12-17T08:00:00Z",
  "expected_delivery": "2026-12-20T18:00:00Z",
  "status": "CREATED",
  "status_code": 0,
  "created_at": "2026-12-17T07:40:12.123456Z",
  "updated_at": "2026-12-17T07:40:12.123456Z"
}
```

---

## 4. Get Single Shipment

### `GET /api/shipments/{id}`

**Example Request:** `GET /api/shipments/KM-1024`

**Example Response (`200 OK`):**
```json
{
  "id": 4,
  "shipment_id": "KM-1024",
  "product_name": "Premium A4 Multipurpose Paper 80 GSM",
  "supplier": "ITC Paperboards and Specialty Papers",
  "origin": "Bhadrachalam, Telangana",
  "destination": "Hyderabad Banjara Wholesale, Telangana",
  "quantity": 600,
  "dispatch_date": "2026-12-16T09:00:00Z",
  "expected_delivery": "2026-12-18T15:00:00Z",
  "status": "IN_TRANSIT",
  "status_code": 2,
  "created_at": "2026-12-15T08:00:00Z",
  "updated_at": "2026-12-17T14:00:00Z"
}
```

---

## 5. Update Shipment Status

### `PATCH /api/shipments/{id}/status`

Appends a new timestamped entry to `shipment_history` and broadcasts `shipment_status_updated` over `/ws/shipments`.

**Example Request JSON:**
```json
{
  "status": "OUT_FOR_DELIVERY",
  "location": "Hyderabad Uppal Hub",
  "remarks": "Loaded on local delivery van",
  "updated_by": "hub-operator"
}
```

**Example Response (`200 OK`):**
```json
{
  "id": 4,
  "shipment_id": "KM-1024",
  "product_name": "Premium A4 Multipurpose Paper 80 GSM",
  "supplier": "ITC Paperboards and Specialty Papers",
  "origin": "Bhadrachalam, Telangana",
  "destination": "Hyderabad Banjara Wholesale, Telangana",
  "quantity": 600,
  "dispatch_date": "2026-12-16T09:00:00Z",
  "expected_delivery": "2026-12-18T15:00:00Z",
  "status": "OUT_FOR_DELIVERY",
  "status_code": 3,
  "created_at": "2026-12-15T08:00:00Z",
  "updated_at": "2026-12-17T07:45:00.000000Z"
}
```

---

## 6. Get Shipment Tracking History

### `GET /api/shipments/{id}/history`

**Example Request:** `GET /api/shipments/KM-1024/history`

**Example Response (`200 OK`):**
```json
[
  {
    "id": 12,
    "shipment_id": "KM-1024",
    "status": "CREATED",
    "status_code": 0,
    "location": "Bhadrachalam Mill",
    "remarks": "600 reams palletized and barcoded",
    "updated_by": "seed-system",
    "timestamp": "2026-12-15T09:00:00Z"
  },
  {
    "id": 13,
    "shipment_id": "KM-1024",
    "status": "DISPATCHED",
    "status_code": 1,
    "location": "Bhadrachalam Loading Bay",
    "remarks": "Handed over to regional fleet",
    "updated_by": "seed-system",
    "timestamp": "2026-12-16T10:00:00Z"
  },
  {
    "id": 14,
    "shipment_id": "KM-1024",
    "status": "IN_TRANSIT",
    "status_code": 2,
    "location": "Warangal Transit Hub",
    "remarks": "En route to Hyderabad wholesale hub",
    "updated_by": "seed-system",
    "timestamp": "2026-12-17T11:00:00Z"
  }
]
```

---

## 7. Dashboard Statistics

### `GET /api/dashboard/stats`

**Example Response (`200 OK`):**
```json
{
  "total_shipments": 20,
  "active_shipments": 15,
  "delivered_count": 4,
  "delayed_count": 3,
  "cancelled_count": 1,
  "in_transit_count": 4,
  "total_quantity": 12360,
  "on_time_rate": 57.14,
  "status_breakdown": {
    "CREATED": 2,
    "DISPATCHED": 3,
    "IN_TRANSIT": 4,
    "OUT_FOR_DELIVERY": 3,
    "DELIVERED": 4,
    "DELAYED": 3,
    "CANCELLED": 1
  },
  "status_enum_mapping": {
    "CREATED": 0,
    "DISPATCHED": 1,
    "IN_TRANSIT": 2,
    "OUT_FOR_DELIVERY": 3,
    "DELIVERED": 4,
    "DELAYED": 5,
    "CANCELLED": 6
  },
  "recent_updates": [
    {
      "id": 60,
      "shipment_id": "KM-1038",
      "status": "OUT_FOR_DELIVERY",
      "status_code": 3,
      "location": "Surat City Depot",
      "remarks": "Out for delivery to recipient",
      "updated_by": "seed-system",
      "timestamp": "2026-12-17T12:00:00Z"
    }
  ]
}
```

---

## 8. Blockchain Verification (Member 3 Adapter)

### `GET /api/shipments/{id}/verification`

**Response when Member 3 module is not yet connected (`200 OK`):**
```json
{
  "shipment_id": "KM-1024",
  "available": false,
  "status": "unavailable",
  "message": "Blockchain verification is unavailable because the blockchain module is not yet enabled/connected.",
  "adapter": "web3_smart_contract",
  "expected_status": "IN_TRANSIT",
  "expected_status_code": 2,
  "blockchain_status": null,
  "blockchain_status_code": null,
  "tx_hash": null,
  "contract_address": null,
  "network": null,
  "verified_at": null,
  "details": {
    "owner": "Member 3 (Blockchain)",
    "required_env": [
      "BLOCKCHAIN_ENABLED=true",
      "BLOCKCHAIN_RPC_URL",
      "BLOCKCHAIN_CONTRACT_ADDRESS",
      "BLOCKCHAIN_ABI_PATH"
    ],
    "status_enum_mapping": {
      "CREATED": 0,
      "DISPATCHED": 1,
      "IN_TRANSIT": 2,
      "OUT_FOR_DELIVERY": 3,
      "DELIVERED": 4,
      "DELAYED": 5,
      "CANCELLED": 6
    }
  }
}
```

---

## 9. ML Delay Prediction (Member 4 Adapter)

### `GET /api/shipments/{id}/prediction`

**Response when Member 4 module is not yet connected (`200 OK`):**
```json
{
  "shipment_id": "KM-1024",
  "available": false,
  "status": "unavailable",
  "message": "ML delay prediction is unavailable because the ML service is not yet enabled/connected.",
  "adapter": "http_ml_service",
  "delay_risk": null,
  "delay_probability": null,
  "predicted_delivery": null,
  "confidence": null,
  "model_version": null,
  "factors": null,
  "details": {
    "owner": "Member 4 (ML)",
    "required_env": [
      "ML_ENABLED=true",
      "ML_SERVICE_URL=http://localhost:8001"
    ],
    "expected_endpoint": "POST {ML_SERVICE_URL}/predict",
    "request_payload_preview": {
      "shipment_id": "KM-1024",
      "product_name": "Premium A4 Multipurpose Paper 80 GSM",
      "supplier": "ITC Paperboards and Specialty Papers",
      "origin": "Bhadrachalam, Telangana",
      "destination": "Hyderabad Banjara Wholesale, Telangana",
      "quantity": 600,
      "dispatch_date": "2026-12-16T09:00:00",
      "expected_delivery": "2026-12-18T15:00:00",
      "status": "IN_TRANSIT",
      "status_code": 2
    }
  }
}
```

---

## 10. Real-Time WebSocket Stream

### `WS /ws/shipments`

On connect, server sends:
```json
{
  "event": "connected",
  "timestamp": "2026-12-17T07:50:00Z",
  "data": {
    "message": "Subscribed to KiranaMate real-time shipment updates.",
    "active_connections": 1
  }
}
```

On `POST /api/shipments` or `PATCH /api/shipments/{id}/status`, server broadcasts:
```json
{
  "event": "shipment_status_updated",
  "timestamp": "2026-12-17T07:52:00Z",
  "data": {
    "shipment": {
      "id": 4,
      "shipment_id": "KM-1024",
      "status": "OUT_FOR_DELIVERY",
      "status_code": 3
    },
    "history": {
      "id": 65,
      "shipment_id": "KM-1024",
      "status": "OUT_FOR_DELIVERY",
      "status_code": 3,
      "location": "Hyderabad Uppal Hub",
      "remarks": "Loaded on local delivery van",
      "updated_by": "hub-operator",
      "timestamp": "2026-12-17T07:52:00Z"
    }
  }
}
```

---

## Error Responses

**404 Not Found:**
```json
{
  "error": "http_error",
  "message": "Shipment 'KM-9999' was not found.",
  "path": "/api/shipments/KM-9999"
}
```

**422 Validation Error:**
```json
{
  "error": "validation_error",
  "message": "Request validation failed.",
  "details": [],
  "path": "/api/shipments"
}
```
