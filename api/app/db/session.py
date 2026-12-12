"""SQLAlchemy engine and request-scoped session dependency."""

from collections.abc import Generator

from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings, normalize_database_url


def build_connect_args(url: str) -> dict:
    if url.startswith("sqlite"):
        return {"check_same_thread": False}
    is_pooled_pg = (
        ":6543" in url or "pooler.supabase" in url or "-pooler." in url
    )
    if url.startswith("postgresql") and is_pooled_pg:
        # PgBouncer / Supavisor transaction poolers do not support client-side prepared statements
        return {"prepare_threshold": None}
    return {}


def build_engine(database_url: str | None = None):
    url = normalize_database_url(database_url or get_settings().database_url)
    connect_args = build_connect_args(url)
    engine_kwargs: dict = {
        "connect_args": connect_args,
        "pool_pre_ping": True,
    }
    if not url.startswith("sqlite"):
        engine_kwargs["pool_recycle"] = 300

    engine = create_engine(url, **engine_kwargs)

    if url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def _enable_sqlite_foreign_keys(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


engine = build_engine()
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db() -> Generator[Session]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
