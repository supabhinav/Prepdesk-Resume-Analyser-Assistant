"""Small in-memory sliding-window rate limiter, applied as a FastAPI dependency.

Good enough for a single-instance deployment (Render free tier). If you scale to
several instances, swap this for a Redis-backed limiter.
"""
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request, status

from app.config import get_settings

_hits: dict[str, deque[float]] = defaultdict(deque)
_lock = Lock()


def _client_ip(request: Request) -> str:
    # Render's proxy appends the real client IP as the last X-Forwarded-For
    # entry. Earlier entries come from the client and can be spoofed.
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[-1].strip()
    return request.client.host if request.client else "unknown"


def rate_limit(bucket: str, per_minute: int | None = None):
    settings = get_settings()
    limit = per_minute or (
        settings.rate_limit_auth_per_min if bucket == "auth" else settings.rate_limit_ai_per_min
    )

    async def dependency(request: Request) -> None:
        key = f"{bucket}:{_client_ip(request)}"
        now = time.monotonic()
        with _lock:
            window = _hits[key]
            while window and now - window[0] > 60:
                window.popleft()
            if len(window) >= limit:
                retry = int(60 - (now - window[0])) + 1
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Too many requests. Please wait {retry}s and try again.",
                    headers={"Retry-After": str(retry)},
                )
            window.append(now)

    return dependency
