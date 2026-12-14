# backend/services/booking_service.py
import logging
import threading
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.config import settings
from core.errors import ServiceError
from models import BOOKING_ACTIVE, BOOKING_CANCELLED, BOOKING_COMPLETED, Booking, Room, User
from services.hotel_service import get_room_metadata

audit = logging.getLogger("rajmahal.audit")

# Serialises booking inside one process (covers SQLite, which ignores row locks).
# Across processes PostgreSQL's row lock and exclusion constraint take over.
_BOOKING_LOCK = threading.Lock()


def _now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def validate_stay(start: date, end: date, today: date) -> None:
    if start < today:
        raise ServiceError("Check-in date cannot be in the past.", 400)
    if end <= start:
        raise ServiceError("Check-out date must be after check-in date", 400)
    if (end - start).days > settings.MAX_STAY_NIGHTS:
        raise ServiceError(f"A single stay can be at most {settings.MAX_STAY_NIGHTS} nights.", 400)
    if (start - today).days > settings.MAX_ADVANCE_DAYS:
        raise ServiceError(f"Bookings can be made at most {settings.MAX_ADVANCE_DAYS} days in advance.", 400)


def expire_finished_bookings(db: Session, today: Optional[date] = None) -> int:
    """Mark active bookings whose check-out date has passed as completed."""
    today = today or date.today()
    result = db.execute(
        update(Booking)
        .where(Booking.status == BOOKING_ACTIVE, Booking.end_date < today)
        .values(status=BOOKING_COMPLETED)
    )
    db.commit()
    if result.rowcount:
        audit.info("expired %d finished booking(s)", result.rowcount)
    return result.rowcount or 0


def book_room(db: Session, user: User, room_id: int, start: date, end: date, today: Optional[date] = None) -> Dict[str, Any]:
    today = today or date.today()
    validate_stay(start, end, today)

    with _BOOKING_LOCK:
        room = db.execute(select(Room).where(Room.id == room_id).with_for_update()).scalar_one_or_none()
        if not room:
            raise ServiceError(f"Room with ID {room_id} not found", 404)

        clash = db.execute(
            select(Booking.id).where(
                Booking.room_id == room.id,
                Booking.status == BOOKING_ACTIVE,
                Booking.start_date < end,
                Booking.end_date > start,
            ).limit(1)
        ).first()
        if clash:
            db.rollback()
            raise ServiceError("Room is already booked for the selected dates", 409)

        nights = (end - start).days
        booking = Booking(
            user_id=user.id,
            room_id=room.id,
            start_date=start,
            end_date=end,
            status=BOOKING_ACTIVE,
            price_per_night=room.price,
            total_price=room.price * nights,
        )
        db.add(booking)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise ServiceError("Room is already booked for the selected dates", 409)
        db.refresh(booking)

    audit.info("book booking_id=%s user_id=%s room_id=%s %s..%s", booking.id, user.id, room.id, start, end)
    return {
        "message": f"Room #{room.id} ({room.room_type}) booked successfully!",
        "booking_id": booking.id,
        "room_id": room.id,
        "user_id": user.id,
        "user_name": user.name,
        "status": booking.status,
        "total_price": booking.total_price,
    }


def _serialize(b: Booking, room: Optional[Room], user: Optional[User]) -> Dict[str, Any]:
    meta = get_room_metadata(room.room_type) if room else {}
    return {
        "id": b.id,
        "user_id": b.user_id,
        "user_name": user.name if user else "Unknown Guest",
        "user_email": user.email if user else "",
        "room_id": b.room_id,
        "room_type": room.room_type if room else "Unknown Room",
        "room_price": b.price_per_night if b.price_per_night is not None else (room.price if room else 0),
        "room_image": meta.get('image', ''),
        "start_date": str(b.start_date),
        "end_date": str(b.end_date),
        "status": b.status,
        "total_price": b.total_price,
    }


def get_bookings(db: Session, user: User, scope_all: bool = False, include_cancelled: bool = False) -> List[Dict[str, Any]]:
    """The caller's own bookings; administrators may request everyone's."""
    expire_finished_bookings(db)
    query = (
        db.query(Booking, Room, User)
        .outerjoin(Room, Room.id == Booking.room_id)
        .outerjoin(User, User.id == Booking.user_id)
    )
    if not (scope_all and user.is_admin):
        query = query.filter(Booking.user_id == user.id)
    if not include_cancelled:
        query = query.filter(Booking.status != BOOKING_CANCELLED)
    rows = query.order_by(Booking.id.desc()).all()
    return [_serialize(b, room, owner) for b, room, owner in rows]


def cancel_booking(db: Session, user: User, booking_id: int, today: Optional[date] = None) -> Dict[str, Any]:
    today = today or date.today()
    booking = db.get(Booking, booking_id)
    # A booking that belongs to someone else looks exactly like one that does not exist.
    if not booking or (booking.user_id != user.id and not user.is_admin):
        raise ServiceError(f"Booking ID #{booking_id} not found", 404)
    if booking.status != BOOKING_ACTIVE:
        raise ServiceError(f"Booking #{booking_id} is already {booking.status} and cannot be cancelled.", 409)
    if not user.is_admin and today > booking.start_date:
        raise ServiceError("This stay has already started, so it can no longer be cancelled online.", 409)

    booking.status = BOOKING_CANCELLED
    booking.cancelled_at = _now()
    db.commit()
    audit.info("cancel booking_id=%s by user_id=%s", booking_id, user.id)
    return {
        "message": f"Booking #{booking_id} cancelled successfully! Room #{booking.room_id} is now available.",
        "booking_id": booking_id,
        "status": booking.status,
    }
