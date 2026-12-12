"""Authentication endpoints."""

from fastapi import APIRouter, Response, status

from app.api.deps import CurrentUser, DbSession
from app.core.config import get_settings
from app.core.rate_limit import rate_limit
from app.schemas.auth import LoginRequest, RegisterRequest, UserResponse
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _set_auth_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.auth_cookie_name,
        value=token,
        httponly=True,
        samesite="lax",
        secure=settings.cookie_secure,
        max_age=settings.access_token_expire_minutes * 60,
        path="/",
    )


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
