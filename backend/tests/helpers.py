# backend/tests/helpers.py
from core.security import hash_password
from database import SessionLocal
from models import User

PASSWORD = "Sup3rSecret"


def make_user(email="guest@example.com", name="Guest", password=PASSWORD, is_admin=False):
    with SessionLocal() as db:
        user = User(name=name, email=email, password_hash=hash_password(password), is_admin=is_admin)
        db.add(user)
        db.commit()
        return user.id


def login_headers(client, email="guest@example.com", password=PASSWORD):
    res = client.post("/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['token']}"}
