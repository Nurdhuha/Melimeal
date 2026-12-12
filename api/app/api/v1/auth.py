"""Authentication and frictionless guest session endpoints."""

from fastapi import APIRouter, Request, Response, status

from app.api.deps import CurrentUser, DbSession, extract_session_token
from app.core.config import get_settings
from app.core.rate_limit import rate_limit
from app.core.security import decode_access_token
from app.repositories import user_repo
from app.schemas.auth import GuestNameUpdateRequest, LoginRequest, RegisterRequest, UserResponse
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_auth_cookie(response: Response, token: str, max_age_seconds: int | None = None) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.auth_cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=max_age_seconds or settings.access_token_expire_minutes * 60,
        path="/",
    )


@router.post(
    "/guest",
    response_model=UserResponse,
    dependencies=[rate_limit("auth_guest", max_requests=30, window_seconds=60)],
)
def ensure_guest_session(request: Request, response: Response, db: DbSession) -> UserResponse:
    token = extract_session_token(request)

    if token:
        payload = decode_access_token(token)
        if payload and payload.get("sub"):
            existing = user_repo.get_user_by_id(db, str(payload["sub"]))
            if existing:
                return auth_service.to_user_response(db, existing)

    user_dto, new_token = auth_service.create_guest_session(db)
    _set_auth_cookie(
        response,
        new_token,
        max_age_seconds=auth_service.GUEST_SESSION_MINUTES * 60,
    )
    return user_dto


@router.post(
    "/guest/reset",
    response_model=UserResponse,
    dependencies=[rate_limit("auth_guest_reset", max_requests=15, window_seconds=60)],
)
def reset_guest_session(response: Response, db: DbSession) -> UserResponse:
    user_dto, new_token = auth_service.create_guest_session(db)
    _set_auth_cookie(
        response,
        new_token,
        max_age_seconds=auth_service.GUEST_SESSION_MINUTES * 60,
    )
    return user_dto


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[rate_limit("auth_register", max_requests=10, window_seconds=60)],
)
def register(payload: RegisterRequest, response: Response, db: DbSession) -> UserResponse:
    user_dto, token = auth_service.register_user(db, payload)
    _set_auth_cookie(response, token)
    return user_dto


@router.post(
    "/login",
    response_model=UserResponse,
    dependencies=[rate_limit("auth_login", max_requests=10, window_seconds=60)],
)
def login(payload: LoginRequest, response: Response, db: DbSession) -> UserResponse:
    user_dto, token = auth_service.login_user(db, payload)
    _set_auth_cookie(response, token)
    return user_dto


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(key=settings.auth_cookie_name, path="/")


@router.get("/me", response_model=UserResponse)
def me(current_user: CurrentUser, db: DbSession) -> UserResponse:
    return auth_service.to_user_response(db, current_user)


@router.patch("/me", response_model=UserResponse)
def update_me(
    payload: GuestNameUpdateRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> UserResponse:
    return auth_service.update_guest_name(db, current_user, payload.full_name)
