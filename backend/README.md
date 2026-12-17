# KiranaMate Smart Shipment Tracker — Backend

FastAPI backend for **KiranaMate Smart Shipment Tracker**, built with SQLite + SQLAlchemy, real-time WebSockets, and modular service adapters for Blockchain (Member 3) and ML Delay Prediction (Member 4).

## Architecture

```
backend/
├── main.py                  # FastAPI app, lifespan seeding, CORS, WebSocket /ws/shipments
├── config.py                # Environment configuration loader
├── database.py              # SQLite + SQLAlchemy engine, SessionLocal, init_db
├── models.py                # Shipment & ShipmentHistory ORM models + status enums
├── schemas.py               # Pydantic v2 validation and response schemas
├── websocket_manager.py     # Real-time WebSocket ConnectionManager
├── routes/
│   ├── health.py            # GET /health
│   ├── shipments.py         # /api/shipments/* endpoints
│   └── dashboard.py         # GET /api/dashboard/stats
├── services/
│   ├── shipment_service.py  # Core CRUD, history tracking, dashboard analytics
│   ├── seed_data.py         # 20 synthetic paper shipment records (including KM-1024)
│   ├── blockchain_service.py# Member 3 Web3 adapter (explicit unavailable until connected)
│   └── ml_service.py        # Member 4 HTTPX ML adapter (explicit unavailable until connected)
├── tests/
│   └── test_api.py          # Automated API & WebSocket tests
├── API_DOCS.md              # Request/Response JSON reference for teammates
├── requirements.txt
├── .env.example
└── .gitignore
```

## Quick Start (Existing Virtual Environment)

From `c:\Users\ASUS\kiranamate\backend`:

```powershell
# Activate existing venv
.\venv\Scripts\Activate.ps1

# Copy environment template if customizing Member 3 / Member 4 adapters
Copy-Item .env.example .env

# Run API server on port 8000
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Interactive Swagger docs: `http://localhost:8000/docs`  
See [API_DOCS.md](./API_DOCS.md) for teammate request/response JSON contracts.

## Running Tests

```powershell
.\venv\Scripts\python.exe -m unittest discover -s tests -v
```

## Status & Smart Contract Enum Mapping

| Status | Blockchain Enum (`uint8`) |
| --- | --- |
| `CREATED` | `0` |
| `DISPATCHED` | `1` |
| `IN_TRANSIT` | `2` |
| `OUT_FOR_DELIVERY` | `3` |
| `DELIVERED` | `4` |
| `DELAYED` | `5` |
| `CANCELLED` | `6` |

## Team Integration Notes

- **Member 1 (Frontend - React):** Connect to `http://localhost:8000/api/...` and `ws://localhost:8000/ws/shipments`. CORS is pre-configured for `localhost:3000` and `localhost:5173`.
- **Member 3 (Blockchain):** Set `BLOCKCHAIN_ENABLED=true`, `BLOCKCHAIN_RPC_URL`, `BLOCKCHAIN_CONTRACT_ADDRESS`, and `BLOCKCHAIN_ABI_PATH` in `.env`. The adapter expects `getShipmentStatus(string)` or `getShipment(string)` returning enum code `0..6`.
- **Member 4 (ML):** Expose `POST /predict` on your service and set `ML_ENABLED=true` and `ML_SERVICE_URL` in `.env`.
