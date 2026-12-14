# backend/models.py
from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, Date, DateTime, ForeignKey, Index, Integer, String
from database import Base

BOOKING_ACTIVE = "active"
BOOKING_COMPLETED = "completed"
BOOKING_CANCELLED = "cancelled"


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(Base):
    __tablename__ = 'user'

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), nullable=True)
    email = Column(String(120), unique=True, index=True, nullable=True)
    # Argon2 hash. NULL for accounts that still have to choose a password.
    password_hash = Column(String(255), nullable=True)
    must_reset_password = Column(Boolean, nullable=False, default=False)
    is_admin = Column(Boolean, nullable=False, default=False)
    age = Column(Integer, nullable=True)
    address = Column(String(200), nullable=True)
    created_at = Column(DateTime, default=_utcnow)


class Room(Base):
    __tablename__ = 'room'

    id = Column(Integer, primary_key=True, index=True)
    room_type = Column(String(20), nullable=True)
    price = Column(Integer, nullable=False)
    # Deprecated: availability is derived from bookings (see hotel_service.get_all_rooms).
    is_available = Column(Boolean, default=True)


class Booking(Base):
    __tablename__ = 'booking'
    __table_args__ = (
        Index('ix_booking_room_dates', 'room_id', 'start_date', 'end_date'),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey('user.id'), nullable=True)
    room_id = Column(Integer, ForeignKey('room.id'), nullable=True)
    start_date = Column(Date, nullable=True)
    end_date = Column(Date, nullable=True)
    status = Column(String(12), nullable=False, default=BOOKING_ACTIVE, index=True)
    created_at = Column(DateTime, default=_utcnow)
    cancelled_at = Column(DateTime, nullable=True)
    # Price snapshot so later room price changes do not rewrite history.
    price_per_night = Column(Integer, nullable=True)
    total_price = Column(Integer, nullable=True)
