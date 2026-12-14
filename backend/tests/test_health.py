# backend/tests/test_health.py
from database import get_db
from main import app


def test_health_ok_without_auth(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "db": "ok"}


def test_health_reports_503_when_database_is_down(client):
    class BrokenSession:
        def execute(self, *args, **kwargs):
            raise RuntimeError("connection refused to db.internal:5432 password=secret")

    app.dependency_overrides[get_db] = lambda: BrokenSession()
    try:
        res = client.get("/health")
    finally:
        app.dependency_overrides.pop(get_db, None)
    assert res.status_code == 503
    assert res.json() == {"status": "degraded", "db": "unavailable"}
    assert "secret" not in res.text and "db.internal" not in res.text
