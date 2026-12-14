# backend/tests/test_auth.py

from core.config import settings
from database import SessionLocal
from models import Booking, User
from tests.helpers import PASSWORD, login_headers, make_user


def register(client, email="new@example.com", password=PASSWORD):
    return client.post("/register", json={"name": "New Guest", "email": email, "password": password})


def test_register_returns_token_and_stores_only_a_hash(client):
    res = register(client)
    assert res.status_code == 201
    body = res.json()
    assert body["token"] and body["user"]["email"] == "new@example.com"
    with SessionLocal() as db:
        user = db.query(User).filter(User.email == "new@example.com").one()
        assert user.password_hash.startswith("$argon2")
        assert PASSWORD not in user.password_hash


def test_four_digit_pin_is_no_longer_accepted(client):
    res = register(client, password="1234")
    assert res.status_code == 400
    assert "8 characters" in res.json()["message"]


def test_password_needs_letter_and_number(client):
    assert register(client, password="onlyletters").status_code == 400
    assert register(client, password="12345678").status_code == 400


def test_duplicate_email_conflicts(client):
    assert register(client).status_code == 201
    assert register(client).status_code == 409


def test_login_wrong_password_and_unknown_user_look_identical(client):
    make_user("real@example.com")
    wrong = client.post("/login", json={"email": "real@example.com", "password": "Wrong1234"})
    unknown = client.post("/login", json={"email": "ghost@example.com", "password": "Wrong1234"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_login_lockout_after_repeated_failures(client):
    make_user("real@example.com")
    for _ in range(settings.LOGIN_MAX_FAILURES):
        assert client.post("/login", json={"email": "real@example.com", "password": "Wrong1234"}).status_code == 401
    blocked = client.post("/login", json={"email": "real@example.com", "password": PASSWORD})
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers


def test_protected_endpoints_require_a_token(client):
    assert client.post("/book", json={"room_id": 101, "start_date": "2099-01-01", "end_date": "2099-01-02"}).status_code == 401
    assert client.get("/bookings").status_code == 401
    assert client.delete("/cancel/1").status_code == 401
    assert client.get("/me").status_code == 401


def test_forged_and_garbage_tokens_are_rejected(client):
    make_user("real@example.com")
    for token in ("garbage", "a.b.c"):
        res = client.get("/me", headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 401
    # A client-side "user_id" is never trusted
    res = client.post("/book", json={"room_id": 101, "start_date": "2099-01-01", "end_date": "2099-01-02", "user_id": 1})
    assert res.status_code == 401


def test_me_returns_current_user(client):
    make_user("real@example.com", "Real")
    assert client.get("/me", headers=login_headers(client, "real@example.com")).json()["email"] == "real@example.com"


def test_legacy_account_without_bookings_can_be_claimed_but_one_with_bookings_cannot(client):
    with SessionLocal() as db:
        free = User(name="Old", email="old@example.com", must_reset_password=True)
        owner = User(name="Owner", email="owner@example.com", must_reset_password=True)
        db.add_all([free, owner])
        db.commit()
        from datetime import date
        db.add(Booking(user_id=owner.id, room_id=101, start_date=date(2099, 1, 1), end_date=date(2099, 1, 3)))
        db.commit()
    assert register(client, "old@example.com").status_code == 201
    assert register(client, "owner@example.com").status_code == 409
    # and the legacy account cannot log in without a password
    assert client.post("/login", json={"email": "owner@example.com", "password": PASSWORD}).status_code == 401
