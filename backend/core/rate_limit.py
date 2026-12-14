# backend/core/rate_limit.py
"""Small in-memory sliding-window limiter.

Per process only: with several workers each one keeps its own counters, so use a
shared store (Redis is already in docker-compose) before scaling out.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException, Request

from core.config import settings


class RateLimiter:
    def __init__(self, max_events: int, window_seconds: int):
        self.max_events = max_events
        self.window = window_seconds
        self._events: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def _prune(self, q: deque, now: float) -> None:
        while q and now - q[0] > self.window:
            q.popleft()

    def retry_after(self, key: str) -> int:
        """Seconds until `key` may act again; 0 when it is not limited."""
        now = time.monotonic()
        with self._lock:
            q = self._events.get(key)
            if not q:
                return 0
            self._prune(q, now)
            if len(q) < self.max_events:
                return 0
            return max(1, int(self.window - (now - q[0])) + 1)

    def hit(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            q = self._events[key]
            self._prune(q, now)
            q.append(now)

    def reset(self, key: str) -> None:
        with self._lock:
            self._events.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._events.clear()


login_failures = RateLimiter(settings.LOGIN_MAX_FAILURES, settings.LOGIN_WINDOW_SECONDS)
register_attempts = RateLimiter(settings.REGISTER_MAX_PER_HOUR, 3600)
ai_requests = RateLimiter(settings.AI_MAX_PER_MINUTE, 60)


def client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def too_many(retry_after: int) -> HTTPException:
    return HTTPException(
        status_code=429,
        detail={"message": f"Too many attempts. Please try again in {retry_after} seconds."},
        headers={"Retry-After": str(retry_after)},
    )


def enforce_ai_limit(request: Request) -> None:
    """FastAPI dependency: throttle the AI endpoints per client IP."""
    key = client_ip(request)
    wait = ai_requests.retry_after(key)
    if wait:
        raise too_many(wait)
    ai_requests.hit(key)
