"""Application configuration loaded from environment variables."""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

DEFAULT_DB_PATH = BASE_DIR / "kiranamate.db"
DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{DEFAULT_DB_PATH.as_posix()}")

RAW_CORS_ORIGINS: str = os.getenv(
    "CORS_ORIGINS",
    "http://localhost:3000,http://localhost:5173,http://127.0.0.1:3000,http://127.0.0.1:5173",
)
CORS_ORIGINS: list[str] = [
    origin.strip() for origin in RAW_CORS_ORIGINS.split(",") if origin.strip()
]

# Blockchain adapter configuration (Member 3) & Local Audit Chain URL
BLOCKCHAIN_ENABLED: bool = os.getenv("BLOCKCHAIN_ENABLED", "false").lower() == "true"
BLOCKCHAIN_API_URL: str = os.getenv("BLOCKCHAIN_API_URL", "").strip().rstrip("/")
BLOCKCHAIN_API_TIMEOUT_SECONDS: float = float(
    os.getenv("BLOCKCHAIN_API_TIMEOUT_SECONDS", "5.0")
)
BLOCKCHAIN_APP_ENABLED: bool = (
    os.getenv(
        "BLOCKCHAIN_APP_ENABLED",
        os.getenv("BLOCKCHAIN_ENABLED", "false"),
    ).lower()
    == "true"
)
BLOCKCHAIN_RPC_URL: str = os.getenv("BLOCKCHAIN_RPC_URL", "").strip()
BLOCKCHAIN_CONTRACT_ADDRESS: str = os.getenv("BLOCKCHAIN_CONTRACT_ADDRESS", "").strip()
BLOCKCHAIN_ABI_PATH: str = os.getenv("BLOCKCHAIN_ABI_PATH", "").strip()
BLOCKCHAIN_NETWORK_NAME: str = os.getenv("BLOCKCHAIN_NETWORK_NAME", "sepolia").strip()

# ML prediction adapter configuration (Member 4)
ML_ENABLED: bool = os.getenv("ML_ENABLED", "false").lower() == "true"
ML_SERVICE_URL: str = os.getenv("ML_SERVICE_URL", "").strip().rstrip("/")
ML_TIMEOUT_SECONDS: float = float(os.getenv("ML_TIMEOUT_SECONDS", "5.0"))
INVENTORY_FORECAST_ENABLED: bool = (
    os.getenv(
        "INVENTORY_FORECAST_ENABLED",
        os.getenv("ML_ENABLED", "false"),
    ).lower()
    == "true"
)

HOST: str = os.getenv("HOST", "0.0.0.0")
PORT: int = int(os.getenv("PORT", "8000"))
