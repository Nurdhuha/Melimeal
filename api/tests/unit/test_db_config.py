"""Unit tests for Neon and Supabase PostgreSQL URL normalization and connection arguments."""

import pytest

from app.core.config import Settings, normalize_database_url
from app.db.session import build_connect_args


def test_neon_pooled_url_normalizes_with_prepare_threshold_none():
    raw = "postgresql://neondb_owner:secret@ep-dawn-cherry-pooler.us-east-2.aws.neon.tech/neondb"
    normalized = normalize_database_url(raw)
    assert normalized.startswith("postgresql+psycopg://")
    assert "sslmode=require" in normalized
    assert build_connect_args(normalized) == {"prepare_threshold": None}


def test_neon_unpooled_url_keeps_prepared_statements_enabled():
    raw = "postgresql://neondb_owner:secret@ep-dawn-cherry.us-east-2.aws.neon.tech/neondb?sslmode=require"
    normalized = normalize_database_url(raw)
    assert normalized.startswith("postgresql+psycopg://")
    assert build_connect_args(normalized) == {}


def test_supabase_postgres_urls_normalize_to_psycopg_with_ssl():
    raw = "postgresql://postgres.abc:pass%23word@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"
    normalized = normalize_database_url(raw)
    assert normalized.startswith("postgresql+psycopg://")
    assert "sslmode=require" in normalized
    assert build_connect_args(normalized) == {"prepare_threshold": None}


def test_legacy_postgres_scheme_normalized():
    raw = "postgres://user:secret@db.xyz.supabase.co:5432/postgres"
    normalized = normalize_database_url(raw)
    assert normalized == "postgresql+psycopg://user:secret@db.xyz.supabase.co:5432/postgres?sslmode=require"


def test_sqlite_url_unchanged():
    raw = "sqlite:///./melimeal.db"
    assert normalize_database_url(raw) == raw
    assert build_connect_args(raw) == {"check_same_thread": False}


def test_vercel_origins_and_security_defaults():
    settings = Settings(
        _env_file=None,
        app_env="production",
        jwt_secret_key="a" * 40,
        cors_origins="https://melimeal.vercel.app/",
        vercel_env="preview",
        vercel_url="melimeal-git-main.vercel.app",
        vercel_project_production_url="melimeal.vercel.app",
    )
    assert settings.cookie_secure is True
    assert settings.cors_origin_list == [
        "https://melimeal.vercel.app",
        "https://melimeal-git-main.vercel.app",
    ]


def test_vercel_preview_rejects_default_jwt_secret():
    with pytest.raises(ValueError):
        Settings(_env_file=None, vercel_env="preview")
