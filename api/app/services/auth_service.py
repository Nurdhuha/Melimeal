"""Authentication application service."""

import secrets
import uuid

from fastapi import status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.core.security import create_access_token, hash_password, verify_password
from app.db.models import User
from app.repositories import profile_repo, user_repo
from app.schemas.auth import LoginRequest, RegisterRequest, UserResponse

GUEST_SESSION_MINUTES = 60 * 24 * 30


def register_user(db: Session, payload: RegisterRequest) -> tuple[UserResponse, str]:
    if user_repo.get_user_by_username(db, payload.username):
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "USERNAME_EXISTS",
            "Username telah digunakan. Silakan pilih username lain.",
            [{"field": "username", "issue": "Username sudah terdaftar"}],
        )
    if user_repo.get_user_by_email(db, payload.email):
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "EMAIL_EXISTS",
            "Alamat email sudah terdaftar.",
            [{"field": "email", "issue": "Email sudah terdaftar"}],
        )

    try:
        user = user_repo.create_user(
            db,
            username=payload.username,
            email=payload.email,
            full_name=payload.full_name.strip(),
            password_hash=hash_password(payload.password),
        )
    except IntegrityError as exc:
        db.rollback()
        raise ApiError(
            status.HTTP_409_CONFLICT,
            "ACCOUNT_EXISTS",
            "Username atau email telah terdaftar.",
        ) from exc

    token = create_access_token(user.id, user.username)
    return to_user_response(db, user), token


def login_user(db: Session, payload: LoginRequest) -> tuple[UserResponse, str]:
    user = user_repo.get_user_by_username_or_email(db, payload.username_or_email)
    if not user or not verify_password(payload.password, user.password_hash):
        raise ApiError(
            status.HTTP_401_UNAUTHORIZED,
            "INVALID_CREDENTIALS",
            "Username/email atau kata sandi salah.",
        )
    token = create_access_token(user.id, user.username)
    return to_user_response(db, user), token


def create_guest_session(db: Session, full_name: str = "Pengguna Tamu") -> tuple[UserResponse, str]:
    guest_slug = f"guest_{uuid.uuid4().hex[:12]}"
    user = user_repo.create_user(
        db,
        username=guest_slug,
        email=f"{guest_slug}@guest.melimeal.local",
        full_name=full_name.strip() or "Pengguna Tamu",
        password_hash=f"!guest:{secrets.token_hex(24)}",
    )
    token = create_access_token(user.id, user.username, expires_minutes=GUEST_SESSION_MINUTES)
    return to_user_response(db, user), token


def update_guest_name(db: Session, user: User, full_name: str) -> UserResponse:
    updated = user_repo.update_user_full_name(db, user, full_name)
    return to_user_response(db, updated)


def to_user_response(db: Session, user: User) -> UserResponse:
    has_profile = profile_repo.get_active_profile(db, user.id) is not None
    return UserResponse(
        id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        created_at=user.created_at,
        has_profile=has_profile,
    )
