# backend/services/hotel_service.py
from datetime import date
from typing import Optional, List, Dict, Any
from sqlalchemy.orm import Session
from models import Room, Booking, BOOKING_ACTIVE

ROOM_META = {
    'Single': {
        'image': 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=800&q=80',
        'amenities': ['Free High-Speed Wi-Fi', 'Air Conditioning', 'Flat-screen TV', 'Dedicated Workspace'],
        'capacity': 1,
        'description': 'Cozy and comfortable private room designed for solo travelers or professionals.'
    },
    'Double': {
        'image': 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=800&q=80',
        'amenities': ['Free Wi-Fi', 'Queen-sized Bed', 'En-suite Bathroom', 'Smart TV', 'Tea & Coffee Maker'],
        'capacity': 2,
        'description': 'Spacious and stylish room ideal for couples or pairs looking for relaxation.'
    },
    'Suite': {
        'image': 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80',
        'amenities': ['King Bed', 'Separate Living Area', 'Balcony with City View', 'Complimentary Breakfast', 'Mini Bar'],
        'capacity': 3,
        'description': 'Premium executive suite featuring panoramic views, luxury bedding, and lounge area.'
    },
    'Deluxe': {
        'image': 'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=800&q=80',
        'amenities': ['Panoramic Skyline View', 'Marble Bathroom & Bathtub', '24/7 Room Service', 'King Bed'],
        'capacity': 2,
        'description': 'Opulent deluxe haven offering bespoke furniture and lavish spa-style bathroom.'
    },
    'Family': {
        'image': 'https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=800&q=80',
        'amenities': ['2 Double Beds', 'Kid-friendly Setup', 'Spacious Lounge', 'Kitchenette', 'Free Breakfast'],
        'capacity': 4,
        'description': 'Generously sized family retreat with dual bedding, entertainment system, and full comfort.'
    },
    'Luxury Suite': {
        'image': 'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=800&q=80',
        'amenities': ['Private Jacuzzi', 'Butler Service', 'Private Terrace', 'Complimentary Champagne & Dining'],
        'capacity': 4,
        'description': 'The pinnacle of grandeur and sophistication with world-class hospitality and private terrace.'
    }
}

def get_room_metadata(room_type: str) -> Dict[str, Any]:
    for key in ['Luxury Suite', 'Family', 'Deluxe', 'Suite', 'Double', 'Single']:
        if key.lower() in (room_type or '').lower():
            return ROOM_META[key]
    return ROOM_META['Double']

def occupied_room_ids(db: Session, check_in: Optional[date] = None, check_out: Optional[date] = None, today: Optional[date] = None) -> set:
    """Rooms that cannot be booked.

    With a check_in/check_out window: rooms with an active booking overlapping it.
    Without one: rooms with any active booking that has not ended yet (the
    conservative "shown as booked" behaviour the room cards rely on).
    """
    query = db.query(Booking.room_id).filter(Booking.status == BOOKING_ACTIVE)
    if check_in and check_out:
        query = query.filter(Booking.start_date < check_out, Booking.end_date > check_in)
    else:
        query = query.filter(Booking.end_date >= (today or date.today()))
    return {row[0] for row in query.distinct().all()}

def get_all_rooms(
    db: Session,
    show_all: bool = False,
    check_in: Optional[date] = None,
    check_out: Optional[date] = None,
    today: Optional[date] = None,
) -> List[Dict[str, Any]]:
    taken = occupied_room_ids(db, check_in, check_out, today)
    rooms = db.query(Room).order_by(Room.id).all()

    result = []
    for r in rooms:
        available = r.id not in taken
        if not show_all and not available:
            continue
        meta = get_room_metadata(r.room_type)
        result.append({
            "id": r.id,
            "type": r.room_type,
            "price": r.price,
            "is_available": available,
            "image": meta['image'],
            "amenities": meta['amenities'],
            "capacity": meta['capacity'],
            "description": meta['description']
        })
    return result
