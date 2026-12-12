"""Thread-safe in-memory sliding-window rate limiter for FastAPI endpoints."""

import threading
import time
from collections import defaultdict, deque

from fastapi import Depends, Request, status

from app.core.errors import ApiError


class SlidingWindowRateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        cutoff = now - window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= max_requests:
                raise ApiError(
                    status.HTTP_429_TOO_MANY_REQUESTS,
                    "RATE_LIMIT_EXCEEDED",
                    "Terlalu banyak permintaan dalam waktu singkat. Silakan tunggu sebentar dan coba lagi.",
                )
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


rate_limiter = SlidingWindowRateLimiter()


def _client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(scope: str, max_requests: int, window_seconds: int):
    def _dependency(request: Request) -> None:
        key = f"{scope}:{_client_ip(request)}"
        rate_limiter.check(key, max_requests=max_requests, window_seconds=window_seconds)

    return Depends(_dependency)
