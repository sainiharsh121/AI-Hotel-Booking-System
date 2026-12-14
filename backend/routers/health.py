# backend/routers/health.py
"""Liveness/readiness probe for Docker and load balancers. Unauthenticated, no secrets or versions."""
import logging

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.orm import Session

from database import get_db

router = APIRouter(tags=["health"])
logger = logging.getLogger("rajmahal.health")


@router.get("/health")
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        logger.exception("Health check: database unavailable")
        return JSONResponse(status_code=503, content={"status": "degraded", "db": "unavailable"})
    return {"status": "ok", "db": "ok"}
