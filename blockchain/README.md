# KiranaMate Demo Blockchain API

A browser-deployable Python/FastAPI prototype for the hackathon. It records shipment creation and status changes as hash-linked blocks and exposes a chain integrity check.

## Run in Replit (no local installation)

1. Create a Python Repl at https://replit.com/
2. Upload these project files (or import this ZIP).
3. Replit should detect `requirements.txt` and install dependencies.
4. Set the Run command to:

   `uvicorn app.main:app --host 0.0.0.0 --port 8000`

5. Click Run. Open `/docs` on the generated app URL to test the API.

## API endpoints

- `GET /health`
- `POST /shipments`
- `GET /shipments`
- `GET /shipments/{shipment_id}`
- `POST /shipments/{shipment_id}/status`
- `GET /blockchain/blocks`
- `GET /blockchain/verify`

## Example: create a shipment

```json
{
  "shipment_id": "KM-1024",
  "product_name": "A4 Paper",
  "supplier": "Dunder Mifflin",
  "origin": "Bengaluru Warehouse",
  "destination": "Retail Store",
  "expected_delivery": "2026-12-20"
}
```

## Example: update status

POST `/shipments/KM-1024/status`

```json
{
  "status": "DISPATCHED",
  "updated_by": "Warehouse operator",
  "note": "Shipment handed to carrier"
}
```

Valid statuses: `CREATED`, `DISPATCHED`, `IN_TRANSIT`, `OUT_FOR_DELIVERY`, `DELIVERED`, `DELAYED`, `CANCELLED`, `DELIVERY_FAILED`.

## Important demo limitations

- This is a **single-server, in-memory demo chain**, not a decentralised public blockchain.
- All shipment events are hash-linked. `/blockchain/verify` checks each block hash and previous-hash link.
- Data is lost when the server restarts. Add persistent storage before relying on it for a longer-running demo.
- Hash linking makes edits detectable when verified; it does not prove that a physical shipment event actually happened.
- CORS is open for hackathon integration. Restrict `allow_origins` to your frontend URL before production.
