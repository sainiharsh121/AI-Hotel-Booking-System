# backend/schemas.py
import re
from datetime import date
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _clean_email(value: str) -> str:
    value = (value or "").strip().lower()
    if not _EMAIL_RE.match(value) or len(value) > 120:
        raise ValueError("Please enter a valid email address.")
    return value


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=50)
    email: str
    password: str = Field(..., max_length=128)
    age: Optional[int] = Field(25, ge=18, le=120)
    address: Optional[str] = Field("", max_length=200)

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Please enter your full name.")
        return v

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return _clean_email(v)


class LoginRequest(BaseModel):
    email: str = Field(..., max_length=120)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        return (v or "").strip().lower()


class UserResponse(BaseModel):
    id: int
    name: str
    email: str
    is_admin: bool = False

    model_config = ConfigDict(from_attributes=True)


class BookingRequest(BaseModel):
    """Booking payload. user_id / user_email sent by older clients are ignored:
    the booking always belongs to the authenticated user."""
    room_id: int = Field(..., ge=1)
    start_date: date
    end_date: date


class AIChatMessage(BaseModel):
    role: str = Field(..., max_length=20)
    content: str = Field(..., max_length=1000)


class AIChatRequest(BaseModel):
    message: str = Field("", max_length=500)
    history: List[AIChatMessage] = Field(default_factory=list, max_length=10)
    context: Dict[str, Any] = Field(default_factory=dict)

    @field_validator("context")
    @classmethod
    def _context_size(cls, v: Dict[str, Any]) -> Dict[str, Any]:
        if len(v) > 20:
            raise ValueError("Too many context fields.")
        return v


class AIRecommendRequest(BaseModel):
    budget_max: Optional[int] = Field(None, ge=0, le=10_000_000)
    guests: Optional[int] = Field(None, ge=1, le=20)


class AICompareRequest(BaseModel):
    room_ids: List[int] = Field(default_factory=list, max_length=10)
