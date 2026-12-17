# KiranaMate Backend API

Base URL: `http://localhost:8000`  
Swagger: `http://localhost:8000/docs`  
OpenAPI: `http://localhost:8000/openapi.json`  
WebSocket: `ws://localhost:8000/ws/shipments`

Path `{id}` accepts either numeric database ID or the shipment tracking ID.

## Health
`GET /health` → `{ "status": "ok", "service": "...", "database": "connected", "websocket_connections": 0, "adapters": {}, "timestamp": "ISO-8601" }`.

## Shipments
`GET /api/shipments?status=IN_TRANSIT&search=KM&skip=0&limit=100` → `{ "total": 1, "items": [Shipment] }`.

`POST /api/shipments` request:
```json
{"shipment_id":"KM-1045","product_name":"A4 Paper","supplier":"Supplier Co","origin":"Pune","destination":"Mumbai","quantity":50,"dispatch_date":"2026-12-17T08:00:00Z","expected_delivery":"2026-12-20T18:00:00Z","status":"CREATED","location":"Warehouse","remarks":"Packed","supplier_id":"SUP001","distance_km":450,"weather":"Clear","traffic":"Moderate","transport_mode":"Truck"}
```
Response `201`: Shipment object.

Shipment response format:
```json
{"id":1,"shipment_id":"KM-1045","product_name":"A4 Paper","supplier":"Supplier Co","origin":"Pune","destination":"Mumbai","quantity":50,"dispatch_date":"2026-12-17T08:00:00Z","expected_delivery":"2026-12-20T18:00:00Z","status":"CREATED","status_code":0,"supplier_id":"SUP001","distance_km":450,"weather":"Clear","traffic":"Moderate","transport_mode":"Truck","actual_delivery":null,"delay_probability":null,"risk_level":null,"predicted_delay_days":null,"prediction_timestamp":null,"created_at":"ISO-8601","updated_at":"ISO-8601"}
```

`GET /api/shipments/{id}` → Shipment.  
`PATCH /api/shipments/{id}/status` request `{"status":"IN_TRANSIT","location":"Nagpur","remarks":"Departed","updated_by":"operator","actual_delivery":null}` → Shipment; adds a history event and broadcasts WebSocket update.  
`GET /api/shipments/{id}/history` → `[ {"id":1,"shipment_id":"KM-1045","status":"CREATED","status_code":0,"location":"Warehouse","remarks":"Packed","updated_by":"system","timestamp":"ISO-8601"} ]`.

## Dashboard
`GET /api/dashboard/stats` → `{ "total_shipments": 20, "active_shipments": 15, "delivered_count": 4, "delayed_count": 3, "cancelled_count": 1, "in_transit_count": 4, "total_quantity": 12360, "on_time_rate": 57.14, "status_breakdown": {}, "status_enum_mapping": {}, "recent_updates": [] }` (values are calculated from current database).

## Blockchain adapter (Member 3)
`GET /api/shipments/{id}/verification` → response includes `shipment_id`, `available`, `status`, `message`, `adapter`, `expected_status`, `expected_status_code`, `blockchain_status`, `blockchain_status_code`, `tx_hash`, `contract_address`, `network`, `verified_at`, and `details`. When unconfigured, `available:false`, `status:"unavailable"`; requires blockchain module/configuration by Member 3.

## ML adapter (Member 4)
`GET /api/shipments/{id}/prediction` → `{"shipment_id":"KM-1045","available":false,"status":"unavailable","message":"...","adapter":"http_ml_service","delay_risk":null,"delay_probability":null,"predicted_delivery":null,"confidence":null,"model_version":null,"factors":null,"details":{}}` while unavailable.

## Database analytics
`GET /ai/analytics` → `total_shipments`, `delivered_shipments`, `in_transit_shipments`, `delayed_shipments`, `pending_shipments`, `cancelled_shipments`, nullable completed-delivery metrics, `high_risk_shipments`, `status_distribution`, `daily_trends`, `supplier_distribution`.

`GET /ai/supplier-performance` → `reliability_methodology`, `suppliers` (each includes supplier ID/name, totals, delivered/delayed counts, on-time rate, average delay and reliability metrics).

`GET /ai/high-risk-shipments` → `threshold_low_max`, `threshold_medium_max`, `threshold_high_min`, `count`, `items`.

`POST /ai/predict-delay` request:
```json
{"supplier_id":"SUP001","distance_km":450,"weather":"Heavy Rain","traffic":"High","transport_mode":"Truck","shipment_id":"KM-1045"}
```
`shipment_id` is optional. When Member 4's model is connected, response is `{"shipment_id":"KM-1045","delay_probability":0.82,"risk_level":"HIGH","predicted_delay_days":2}`. The example prediction values are illustrative; this backend returns HTTP 503 when no model is available and does not fabricate a prediction.

## WebSocket
Connect `ws://localhost:8000/ws/shipments`. Initial event: `{"event":"connected","timestamp":"ISO-8601","data":{"message":"Subscribed to KiranaMate real-time shipment updates.","active_connections":1}}`. Send `ping` for `pong`. Shipment create/status changes broadcast event, timestamp, shipment and history data.

Validation failures return HTTP 422; missing shipments return 404; duplicate shipment IDs return 409; unavailable prediction returns 503.

## Checkpoint 2 — Inventory Predictor

Inventory migrations add `inventory_items`, `stock_movements`, `shipment_inventory_links`, and `inventory_predictions`; existing shipment rows are not rewritten. Inventory shortage alerts below are database threshold alerts and are distinct from Member 4's model predictions.

### Inventory endpoints
- `GET /api/inventory` — list inventory items.
- `POST /api/inventory` — create an item. Example: `{"product_id":"P001","product_name":"Rice","sku":"RICE-01","current_stock":120,"unit":"kg","warehouse":"Main","minimum_stock_level":30,"safety_stock":15,"supplier_id":"SUP001","supplier_lead_time":4,"incoming_stock":20}`. Returns the created item (201).
- `GET /api/inventory/{id}` — retrieve an item.
- `PATCH /api/inventory/{id}/stock` — record movement. Consume: `{"movement_type":"CONSUMPTION","quantity":5,"reason":"Daily sales"}`; replenish: `{"movement_type":"INCOMING","quantity":20,"reason":"Purchase received"}`. Returns updated item; insufficient consumption is 422.
- `GET /api/inventory/{id}/history` — movement history.
- `GET /api/inventory/analytics` — item count, aggregate stock, incoming stock, low stock count.
- `GET /api/inventory/shortages` — database low-stock alert list (`current_stock <= minimum_stock_level`), labeled `database_low_stock_alerts`.
- `POST /api/inventory/{id}/shipment-mapping` — explicit mapping request `{"shipment_id":"KM-1024","quantity":20}`. A linked shipment increments inventory once when delivered; the unique source shipment movement prevents duplicate delivery receipts.

### Shortage model and restocking
`POST /ai/predict-shortage` request: `{"product_id":"P001","historical_consumption":[4,5,3,6],"prediction_horizon_days":30}`. Backend features sent to Member 4 include product ID, stock, historical consumption, incoming stock, lead time, safety stock and horizon. Model response must contain `predicted_daily_demand`, `shortage_probability` (0–1), `risk_level`, and `recommended_reorder_quantity`; optional `predicted_stockout_date` and `days_until_stockout` are retained. Returns 503 while model is unavailable; no values are fabricated.

`GET /ai/restock-recommendations` returns saved model recommendations with product name/ID, current stock, recommended reorder quantity, risk, reason, and timestamp. No purchase order is placed automatically.

WebSocket `/ws/shipments` retains shipment event envelopes and also broadcasts `inventory_updated` and `restock_recommendation` events.

**Member integrations:** Member 1 can call these endpoints on the existing API base and subscribe to the existing WebSocket. Member 3's blockchain integration is unchanged. Member 4 can call `register_inventory_predictor(fn)` in `services.ml_service` or expose `POST {ML_SERVICE_URL}/predict-shortage` with `ML_ENABLED=true`; predictor input/output fields are documented above. The original shipment prediction adapter remains available.
