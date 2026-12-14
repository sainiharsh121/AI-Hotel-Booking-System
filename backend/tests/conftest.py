# backend/tests/conftest.py
import os
import sys
import tempfile

# Must run before the app is imported: tests use a throw-away SQLite file,
# never the developer's real database.
_DB_FILE = os.path.join(tempfile.mkdtemp(prefix="rajmahal_tests_"), "test.db")
os.environ["DATABASE_URL"] = f"sqlite:///{_DB_FILE}"
os.environ["JWT_SECRET"] = "test-secret-test-secret-test-secret-123456"
os.environ["ENV"] = "test"

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from fastapi.testclient import TestClient

from core import rate_limit
from database import Base, SessionLocal, engine
from main import app
from models import Room
from tests.helpers import login_headers, make_user  # noqa: F401

@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        for i in range(1, 4):
            db.add(Room(id=100 + i, room_type="Single", price=1200, is_available=True))
        db.add(Room(id=201, room_type="Double", price=2200, is_available=True))
        db.commit()
    for limiter in (rate_limit.login_failures, rate_limit.register_attempts, rate_limit.ai_requests):
        limiter.clear()
    yield


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture
def user_a(client):
    make_user("a@example.com", "Alice")
    return login_headers(client, "a@example.com")


@pytest.fixture
def user_b(client):
    make_user("b@example.com", "Bob")
    return login_headers(client, "b@example.com")
