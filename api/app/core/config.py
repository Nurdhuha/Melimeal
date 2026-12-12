"""Application settings loaded from environment variables."""

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]


def normalize_database_url(raw_url: str) -> str:
    """Normalize Neon/Supabase/PostgreSQL URLs to use psycopg3 and SSL when appropriate."""
    url = raw_url.strip()
    if not url:
        return ""
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://") :]
    elif url.startswith("postgresql://"):
        url = "postgresql+psycopg://" + url[len("postgresql://") :]

    is_managed_pg = any(host in url for host in ("neon.tech", "supabase.co", "supabase.com"))
    if url.startswith("postgresql+psycopg://") and is_managed_pg and "sslmode=" not in url:
        sep = "&" if "?" in url else "?"
        url = f"{url}{sep}sslmode=require"
    return url


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(
            str(REPO_ROOT / ".env"),
            str(REPO_ROOT / ".env.local"),
            ".env",
            ".env.local",
        ),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "Melimeal Clinical Nutrition API"
    api_v1_prefix: str = "/api/v1"
    database_url: str = f"sqlite:///{(REPO_ROOT / 'api' / 'melimeal.db').as_posix()}"
    database_url_unpooled: str = ""
    jwt_secret_key: str = "melimeal-dev-only-secret-key-change-in-production-32chars"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 1440
    auth_cookie_name: str = "melimeal_access_token"
    cookie_secure: bool = False
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

    openai_api_key: str = ""
    llm_base_url: str = "https://api.openai.com/v1"
    llm_model: str = "gpt-4o-mini"

    vercel: str = ""
    vercel_env: str = ""
    vercel_url: str = ""
    vercel_branch_url: str = ""
    vercel_project_production_url: str = ""

    @field_validator("database_url", "database_url_unpooled")
    @classmethod
    def normalize_db_url(cls, value: str) -> str:
        return normalize_database_url(value)

    @model_validator(mode="after")
    def validate_runtime_security(self) -> "Settings":
        is_deployed = self.app_env == "production" or self.vercel_env in {
            "production",
            "preview",
        }
        if is_deployed and (
            len(self.jwt_secret_key) < 32
            or "change" in self.jwt_secret_key.lower()
            or "dev-only" in self.jwt_secret_key.lower()
        ):
            raise ValueError("JWT_SECRET_KEY must be set to a strong >=32 char secret in production.")
        if self.vercel_env in {"production", "preview"}:
            self.cookie_secure = True
        return self

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [
            origin.strip().rstrip("/")
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]
        for raw_host in (
            self.vercel_url,
            self.vercel_branch_url,
            self.vercel_project_production_url,
        ):
            host = raw_host.strip().rstrip("/")
            if not host:
                continue
            origin = host if host.startswith(("http://", "https://")) else f"https://{host}"
            if origin not in origins:
                origins.append(origin)
        return origins


@lru_cache
def get_settings() -> Settings:
    return Settings()
