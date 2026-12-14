# backend/services/auth_service.py
import logging

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.errors import ServiceError
from core.security import create_access_token, hash_password, password_problem, verify_password
from models import Booking, User
from schemas import LoginRequest, RegisterRequest

audit = logging.getLogger("rajmahal.audit")

INVALID_LOGIN = "Invalid email address or password. Please try again."


def public_user(user: User) -> dict:
    return {"id": user.id, "name": user.name, "email": user.email, "is_admin": bool(user.is_admin)}


def register_user(db: Session, data: RegisterRequest) -> dict:
    problem = password_problem(data.password)
    if problem:
        raise ServiceError(problem, 400)

    existing = db.query(User).filter(User.email == data.email).first()
    if existing:
        if existing.password_hash:
            raise ServiceError("An account with this email is already registered. Please sign in.", 409)
        # Legacy/guest account without a password. Without email verification the
        # only safe thing to claim is an account that owns no bookings.
        has_bookings = db.query(Booking.id).filter(Booking.user_id == existing.id).first() is not None
        if has_bookings:
            raise ServiceError(
                "This account has existing bookings and needs a password reset by the hotel desk.", 409
            )
        existing.name = data.name
        existing.password_hash = hash_password(data.password)
        existing.must_reset_password = False
        user = existing
    else:
        user = User(
            name=data.name,
            email=data.email,
            password_hash=hash_password(data.password),
            age=data.age or 25,
            address=data.address or "",
        )
        db.add(user)

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ServiceError("An account with this email is already registered. Please sign in.", 409)
    db.refresh(user)
    audit.info("register user_id=%s", user.id)
    return {
        "message": "Account created successfully! Welcome to Rajmahal Residency.",
        "user": public_user(user),
        "token": create_access_token(user.id),
    }


def login_user(db: Session, data: LoginRequest) -> dict:
    user = db.query(User).filter(User.email == data.email).first()
    # Always run a hash verification (dummy hash when the user is unknown).
    if not verify_password(data.password, user.password_hash if user else None):
        raise ServiceError(INVALID_LOGIN, 401)
    return {
        "message": f"Welcome back, {user.name}!",
        "user": public_user(user),
        "token": create_access_token(user.id),
    }
