# backend/routers/rooms.py
from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from core.errors import ServiceError
from database import get_db
from services.hotel_service import get_all_rooms

router = APIRouter(tags=["Rooms"])


@router.get("/rooms")
def list_rooms(
    all: bool = Query(False, description="Include booked rooms"),
    check_in: Optional[date] = Query(None, description="Availability window start (YYYY-MM-DD)"),
    check_out: Optional[date] = Query(None, description="Availability window end (YYYY-MM-DD)"),
    db: Session = Depends(get_db)
):
    if (check_in is None) != (check_out is None):
        raise ServiceError("Provide both check_in and check_out, or neither.", 400)
    if check_in and check_out and check_out <= check_in:
        raise ServiceError("check_out must be after check_in.", 400)
    return get_all_rooms(db, show_all=all, check_in=check_in, check_out=check_out)
