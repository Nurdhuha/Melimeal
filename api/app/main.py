"""FastAPI application entrypoint."""

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.errors import error_payload, register_exception_handlers

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def create_app() -> FastAPI:
    settings = get_settings()
    is_prod = settings.app_env == "production"

    app = FastAPI(
        title=settings.app_name,
        version="2.0.0",
        openapi_url=None if is_prod else f"{settings.api_v1_prefix}/openapi.json",
        docs_url=None if is_prod else f"{settings.api_v1_prefix}/docs",
        redoc_url=None if is_prod else f"{settings.api_v1_prefix}/redoc",
    )

    @app.middleware("http")
    async def verify_cookie_origin_csrf(request: Request, call_next):
        if (
            request.method in UNSAFE_METHODS
            and settings.auth_cookie_name in request.cookies
        ):
            origin = request.headers.get("origin")
            if origin and origin.rstrip("/") not in {
                o.rstrip("/") for o in settings.cors_origin_list
            }:
                return JSONResponse(
                    status_code=status.HTTP_403_FORBIDDEN,
                    content=error_payload(
                        "CSRF_ORIGIN_FORBIDDEN",
                        "Origin permintaan tidak diizinkan untuk sesi cookie aktif.",
                    ),
                )
        return await call_next(request)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Authorization"],
    )

    register_exception_handlers(app)
    app.include_router(api_router, prefix=settings.api_v1_prefix)
    return app


app = create_app()
