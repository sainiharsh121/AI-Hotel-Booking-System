# backend/routers/auth.py
import logging

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from core.errors import ServiceError
from core.rate_limit import client_ip, login_failures, register_attempts, too_many
from core.security import get_current_user
from database import get_db
from models import User
from schemas import LoginRequest, RegisterRequest
from services import auth_service

router = APIRouter(tags=["Authentication"])
audit = logging.getLogger("rajmahal.audit")


@router.post("/register", status_code=201)
def register(data: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    ip = client_ip(request)
    wait = register_attempts.retry_after(ip)
    if wait:
        raise too_many(wait)
    register_attempts.hit(ip)
    return auth_service.register_user(db, data)


@router.post("/login")
def login(data: LoginRequest, request: Request, db: Session = Depends(get_db)):
    ip_key, email_key = f"ip:{client_ip(request)}", f"email:{data.email}"
    wait = max(login_failures.retry_after(ip_key), login_failures.retry_after(email_key))
    if wait:
        audit.warning("login throttled email=%s ip=%s", data.email, ip_key)
        raise too_many(wait)
    try:
        result = auth_service.login_user(db, data)
    except ServiceError:
        login_failures.hit(ip_key)
        login_failures.hit(email_key)
        audit.warning("login failed email=%s ip=%s", data.email, ip_key)
        raise
    login_failures.reset(email_key)
    audit.info("login user_id=%s", result["user"]["id"])
    return result


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return auth_service.public_user(user)
