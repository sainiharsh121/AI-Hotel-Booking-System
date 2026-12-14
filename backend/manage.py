# backend/manage.py
"""Hotel-desk maintenance commands.

    python manage.py set-password guest@example.com     # prompts for the new password
    python manage.py make-admin   guest@example.com
"""
import getpass
import sys

from core.migrate import require_up_to_date
from core.security import hash_password, password_problem
from database import SessionLocal, engine
from models import User


def _find_user(db, email: str) -> User:
    user = db.query(User).filter(User.email == email.strip().lower()).first()
    if not user:
        raise SystemExit(f"No user with email {email!r}.")
    return user


def set_password(email: str) -> None:
    password = getpass.getpass("New password: ")
    if password != getpass.getpass("Repeat password: "):
        raise SystemExit("Passwords do not match.")
    problem = password_problem(password)
    if problem:
        raise SystemExit(problem)
    with SessionLocal() as db:
        user = _find_user(db, email)
        user.password_hash = hash_password(password)
        user.must_reset_password = False
        db.commit()
    print(f"Password updated for {email}.")


def make_admin(email: str) -> None:
    with SessionLocal() as db:
        user = _find_user(db, email)
        user.is_admin = True
        db.commit()
    print(f"{email} is now an administrator.")


COMMANDS = {"set-password": set_password, "make-admin": make_admin}

if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[1] not in COMMANDS:
        raise SystemExit(__doc__)
    require_up_to_date(engine)
    COMMANDS[sys.argv[1]](sys.argv[2])
