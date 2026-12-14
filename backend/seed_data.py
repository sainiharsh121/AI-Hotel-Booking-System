# backend/seed_data.py
"""
Database Seeding Script for Rajmahal Residency
Seeds 25 luxury rooms across 5 distinct categories + default patron.
Compatible with SQLite and PostgreSQL + pgvector.
"""
import os

from core.migrate import require_up_to_date
from core.security import hash_password, password_problem
from database import SessionLocal, engine
from models import Room, User

CATEGORIES_SPEC = [
    {
        'category': 'Single',
        'price': 1200,
        'start_id': 101,
        'count': 5
    },
    {
        'category': 'Double',
        'price': 2200,
        'start_id': 201,
        'count': 5
    },
    {
        'category': 'Suite',
        'price': 3800,
        'start_id': 301,
        'count': 5
    },
    {
        'category': 'Deluxe',
        'price': 5500,
        'start_id': 401,
        'count': 5
    },
    {
        'category': 'Family',
        'price': 7500,
        'start_id': 501,
        'count': 5
    }
]

def seed_admin(db):
    """Create an administrator from ADMIN_EMAIL / ADMIN_PASSWORD (no hardcoded credentials)."""
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "")
    if not email or not password:
        print("No ADMIN_EMAIL/ADMIN_PASSWORD set - skipping admin user.")
        return
    problem = password_problem(password)
    if problem:
        raise SystemExit(f"ADMIN_PASSWORD rejected: {problem}")
    user = db.query(User).filter(User.email == email).first()
    if user:
        print(f"Admin {email} already exists - left unchanged.")
        return
    db.add(User(name=os.getenv("ADMIN_NAME", "Hotel Admin"), email=email,
                password_hash=hash_password(password), is_admin=True))
    db.commit()
    print(f"Admin user {email} created.")


def seed_database(force_refresh=False):
    require_up_to_date(engine)
    db = SessionLocal()
    try:
        seed_admin(db)

        if force_refresh or db.query(Room).count() < 25:
            # Clear old rooms if refreshing
            db.query(Room).delete()
            db.commit()

            rooms = []
            for spec in CATEGORIES_SPEC:
                for i in range(spec['count']):
                    room_id = spec['start_id'] + i
                    rooms.append(Room(
                        id=room_id,
                        room_type=spec['category'],
                        price=spec['price'],
                        is_available=True
                    ))
            
            db.bulk_save_objects(rooms)
            db.commit()
            print(f"Added {len(rooms)} rooms across 5 categories successfully!")

        print("Database initialized and verified successfully!")
    finally:
        db.close()

if __name__ == '__main__':
    import sys
    force = '--force' in sys.argv
    seed_database(force_refresh=force)
