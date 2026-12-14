# backend/tests/test_rate_limit.py
import pytest

from core import rate_limit
from core.rate_limit import RateLimiter


@pytest.fixture
def clock(monkeypatch):
    now = {"t": 1000.0}
    monkeypatch.setattr(rate_limit.time, "monotonic", lambda: now["t"])
    return now


def test_under_the_limit_is_not_blocked(clock):
    limiter = RateLimiter(max_events=3, window_seconds=60)
    for _ in range(2):
        limiter.hit("k")
    assert limiter.retry_after("k") == 0


def test_blocks_at_the_limit_and_reports_retry_after(clock):
    limiter = RateLimiter(max_events=3, window_seconds=60)
    for _ in range(3):
        limiter.hit("k")
    clock["t"] += 20
    wait = limiter.retry_after("k")
    assert 40 <= wait <= 41


def test_window_expiry_unblocks(clock):
    limiter = RateLimiter(max_events=2, window_seconds=60)
    limiter.hit("k")
    limiter.hit("k")
    assert limiter.retry_after("k") > 0
    clock["t"] += 61
    assert limiter.retry_after("k") == 0


def test_window_slides_instead_of_resetting(clock):
    limiter = RateLimiter(max_events=2, window_seconds=60)
    limiter.hit("k")          # t=0
    clock["t"] += 30
    limiter.hit("k")          # t=30
    clock["t"] += 31          # t=61: first hit expired, second still counts
    assert limiter.retry_after("k") == 0
    limiter.hit("k")
    assert limiter.retry_after("k") > 0


def test_keys_are_independent(clock):
    limiter = RateLimiter(max_events=1, window_seconds=60)
    limiter.hit("a")
    assert limiter.retry_after("a") > 0
    assert limiter.retry_after("b") == 0


def test_reset_and_clear(clock):
    limiter = RateLimiter(max_events=1, window_seconds=60)
    limiter.hit("a")
    limiter.hit("b")
    limiter.reset("a")
    assert limiter.retry_after("a") == 0 and limiter.retry_after("b") > 0
    limiter.clear()
    assert limiter.retry_after("b") == 0
    limiter.reset("never-seen")  # must not raise


def test_too_many_builds_a_429_with_retry_after_header():
    exc = rate_limit.too_many(42)
    assert exc.status_code == 429
    assert exc.headers == {"Retry-After": "42"}
    assert "42" in exc.detail["message"]
