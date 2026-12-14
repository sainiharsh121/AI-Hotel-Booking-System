# backend/tests/test_api.py
from tests.helpers import login_headers, make_user


def test_health_check(client):
    res = client.get("/")
    assert res.status_code == 200
    assert res.json()["status"] == "online"


def test_rooms_list(client):
    rooms = client.get("/rooms?all=true").json()
    assert len(rooms) == 4
    assert {"id", "type", "price", "amenities", "is_available"} <= set(rooms[0])


def test_ai_fallback_resilience(client):
    res = client.post("/ai/chat", json={"message": "Suggest a suite for couple"})
    assert res.status_code == 200
    assert res.json()["source"] == "rule_fallback"


def test_ai_chat_rejects_oversized_message(client):
    res = client.post("/ai/chat", json={"message": "x" * 501})
    assert res.status_code == 422
    assert "message" in res.json()


def test_ai_is_rate_limited(client):
    codes = [client.post("/ai/chat", json={"message": "hi"}).status_code for _ in range(31)]
    assert codes[:30] == [200] * 30
    assert codes[30] == 429


def test_security_headers_and_cors(client):
    res = client.get("/", headers={"Origin": "http://localhost:5173"})
    assert res.headers["x-content-type-options"] == "nosniff"
    assert res.headers["access-control-allow-origin"] == "http://localhost:5173"
    evil = client.get("/", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in evil.headers


def test_oversized_body_rejected(client):
    res = client.post("/login", content=b"x" * 70_000, headers={"Content-Type": "application/json"})
    assert res.status_code == 413


def test_malformed_json_is_a_clean_error(client):
    res = client.post("/login", content=b"{not json", headers={"Content-Type": "application/json"})
    assert res.status_code == 422
    assert "message" in res.json()


def test_removed_user_listing_endpoints(client):
    assert client.get("/users").status_code in (404, 405)
    assert client.post("/users", json={"email": "x@example.com"}).status_code in (404, 405)
