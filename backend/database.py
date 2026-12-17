"""SQLAlchemy database engine, session management, and initialization."""

from __future__ import annotations

from collections.abc import Generator
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

import config

connect_args = {"check_same_thread": False} if config.DATABASE_URL.startswith("sqlite") else {}

engine = create_engine(
    config.DATABASE_URL,
    connect_args=connect_args,
    future=True,
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
    class_=Session,
)


class Base(DeclarativeBase):
    """Base declarative class for SQLAlchemy ORM models."""


def get_db() -> Generator[Session, None, None]:
    """Yield a scoped SQLAlchemy database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def migrate_db() -> None:
    """Safely add new AI/logistics columns to existing SQLite tables without data loss."""
    inspector = inspect(engine)
    if "shipments" not in inspector.get_table_names():
        return

    existing_cols = {col["name"] for col in inspector.get_columns("shipments")}
    new_columns: list[tuple[str, str]] = [
        ("supplier_id", "VARCHAR(64)"),
        ("distance_km", "FLOAT"),
        ("weather", "VARCHAR(100)"),
        ("traffic", "VARCHAR(100)"),
        ("transport_mode", "VARCHAR(100)"),
        ("actual_delivery", "DATETIME"),
        ("delay_probability", "FLOAT"),
        ("risk_level", "VARCHAR(16)"),
        ("predicted_delay_days", "FLOAT"),
        ("prediction_timestamp", "DATETIME"),
    ]

    with engine.begin() as conn:
        for col_name, col_type in new_columns:
            if col_name not in existing_cols:
                conn.execute(text(f"ALTER TABLE shipments ADD COLUMN {col_name} {col_type}"))

        conn.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_shipments_supplier_id ON shipments (supplier_id)"
            )
        )


def init_db() -> None:
    """Create database tables if they do not exist and run safe schema migrations."""
    import models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    migrate_db()


def check_db_connection() -> bool:
    """Verify SQLite/database connectivity."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False
