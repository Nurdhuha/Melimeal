"""FastAPI dependencies for authentication and database session injection."""

from typing import Annotated

from fastapi import Depends, Request, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import ApiError
from app.core.security import decode_access_token
from app.db.models import User
from app.db.session import get_db
from app.repositories import user_repo

DbSession = Annotated[Session, Depends(get_db)]


def extract_session_token(request: Request) -> str | None:
    settings = get_settings()
    token = request.cookies.get(settings.auth_cookie_name)
    if token:
        return token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.lower().startswith("bearer "):
        return auth_header[7:].strip() or None
    return None


def get_current_user(request: Request, db: DbSession) -> User:
    token = extract_session_token(request)

    if not token:
        raise ApiError(
            status.HTTP_401_UNAUTHORIZED,
            "UNAUTHORIZED",
            "Sesi login tidak ditemukan. Silakan masuk terlebih dahulu.",
        )

    payload = decode_access_token(token)
    if not payload or not payload.get("sub"):
        raise ApiError(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_TOKEN",
            "Sesi Anda telah berakhir atau token tidak valid. Silakan masuk kembali.",
        )

    user = user_repo.get_user_by_id(db, str(payload["sub"]))
    if not user:
        raise ApiError(
            status.HTTP_401_UNAUTHORIZED,
            "USER_NOT_FOUND",
            "Akun pengguna tidak ditemukan.",
        )
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
