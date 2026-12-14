# backend/routers/bookings.py
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from core.security import get_current_user
from database import get_db
from models import User
from schemas import BookingRequest
from services import booking_service

router = APIRouter(tags=["Bookings"])


@router.post("/book", status_code=201)
def create_booking(data: BookingRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return booking_service.book_room(db, user, data.room_id, data.start_date, data.end_date)


@router.get("/bookings")
def list_bookings(
    scope: str = Query("mine", pattern="^(mine|all)$", description="'all' is honoured for administrators only"),
    include_cancelled: bool = Query(False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return booking_service.get_bookings(db, user, scope_all=(scope == "all"), include_cancelled=include_cancelled)


@router.delete("/cancel/{booking_id}")
def delete_booking(booking_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return booking_service.cancel_booking(db, user, booking_id)
