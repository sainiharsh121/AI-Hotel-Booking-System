# backend/tests/test_bookings.py
import threading
from datetime import date, timedelta

from database import SessionLocal
from models import BOOKING_ACTIVE, BOOKING_CANCELLED, BOOKING_COMPLETED, Booking
from services.booking_service import expire_finished_bookings
from tests.helpers import login_headers, make_user

TODAY = date.today()


def d(offset: int) -> str:
    return (TODAY + timedelta(days=offset)).isoformat()


def book(client, headers, room=101, start=1, end=3):
    return client.post("/book", json={"room_id": room, "start_date": d(start), "end_date": d(end)}, headers=headers)


# ---- creating ----
def test_book_success_snapshots_price(client, user_a):
    res = book(client, user_a, start=1, end=4)
    assert res.status_code == 201
    body = res.json()
    assert body["status"] == "active" and body["total_price"] == 3 * 1200
    with SessionLocal() as db:
        assert db.get(Booking, body["booking_id"]).price_per_night == 1200


def test_booking_belongs_to_token_user_not_body(client, user_a, user_b):
    res = client.post(
        "/book",
        json={"room_id": 101, "start_date": d(1), "end_date": d(2), "user_id": 999, "user_email": "b@example.com"},
        headers=user_a,
    )
    assert res.status_code == 201
    mine = client.get("/bookings", headers=user_a).json()
    theirs = client.get("/bookings", headers=user_b).json()
    assert len(mine) == 1 and theirs == []


def test_unknown_room_is_404(client, user_a):
    assert book(client, user_a, room=9999).status_code == 404


def test_date_rules(client, user_a):
    assert book(client, user_a, start=-1, end=2).status_code == 400   # past check-in
    assert book(client, user_a, start=3, end=3).status_code == 400    # zero nights
    assert book(client, user_a, start=5, end=2).status_code == 400    # reversed
    assert book(client, user_a, start=1, end=40).status_code == 400   # too long
    assert book(client, user_a, start=400, end=402).status_code == 400  # too far ahead
    bad = client.post("/book", json={"room_id": 101, "start_date": "not-a-date", "end_date": d(2)}, headers=user_a)
    assert bad.status_code == 422 and "message" in bad.json()
    bad = client.post("/book", json={"room_id": "abc", "start_date": d(1), "end_date": d(2)}, headers=user_a)
    assert bad.status_code == 422


# ---- overlap / availability ----
def test_overlapping_dates_conflict_but_adjacent_stays_are_fine(client, user_a, user_b):
    assert book(client, user_a, start=1, end=4).status_code == 201
    assert book(client, user_b, start=3, end=6).status_code == 409     # overlaps
    assert book(client, user_b, start=0, end=2).status_code == 409     # overlaps start
    assert book(client, user_b, start=4, end=6).status_code == 201     # check-in on the other's check-out day
    assert book(client, user_b, room=102, start=1, end=4).status_code == 201  # other room unaffected


def test_rooms_availability_is_derived_from_bookings(client, user_a):
    assert next(r for r in client.get("/rooms?all=true").json() if r["id"] == 101)["is_available"] is True
    book(client, user_a, start=10, end=12)
    rooms = {r["id"]: r for r in client.get("/rooms?all=true").json()}
    assert rooms[101]["is_available"] is False
    assert 101 not in {r["id"] for r in client.get("/rooms").json()}
    # window query is date-accurate: free before the stay, taken during it
    free = {r["id"] for r in client.get(f"/rooms?check_in={d(1)}&check_out={d(5)}").json()}
    taken = {r["id"] for r in client.get(f"/rooms?check_in={d(11)}&check_out={d(13)}").json()}
    assert 101 in free and 101 not in taken
    assert client.get(f"/rooms?check_in={d(1)}").status_code == 400


def test_concurrent_bookings_only_one_wins(client, user_a, user_b):
    results = []

    def attempt(headers):
        results.append(book(client, headers, room=103, start=1, end=3).status_code)

    threads = [threading.Thread(target=attempt, args=(h,)) for h in (user_a, user_b, user_a, user_b)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(results) == [201, 409, 409, 409]


# ---- listing / ownership ----
def test_bookings_list_is_scoped_to_caller(client, user_a, user_b):
    book(client, user_a, room=101)
    book(client, user_b, room=102)
    mine = client.get("/bookings", headers=user_a).json()
    assert [b["room_id"] for b in mine] == [101]
    assert mine[0]["status"] == "active" and mine[0]["total_price"] == 2 * 1200
    # asking for everyone's bookings is ignored for non-admins
    assert [b["room_id"] for b in client.get("/bookings?scope=all", headers=user_a).json()] == [101]


def test_admin_can_see_all_bookings(client, user_a, user_b):
    book(client, user_a, room=101)
    book(client, user_b, room=102)
    make_user("admin@example.com", "Admin", is_admin=True)
    admin = login_headers(client, "admin@example.com")
    assert len(client.get("/bookings?scope=all", headers=admin).json()) == 2
    assert client.get("/bookings", headers=admin).json() == []


# ---- cancelling ----
def test_cannot_cancel_someone_elses_booking(client, user_a, user_b):
    booking_id = book(client, user_a).json()["booking_id"]
    res = client.delete(f"/cancel/{booking_id}", headers=user_b)
    assert res.status_code == 404  # indistinguishable from "does not exist"
    assert client.get("/bookings", headers=user_a).json()[0]["status"] == "active"


def test_cancel_frees_the_room_and_keeps_a_record(client, user_a, user_b):
    booking_id = book(client, user_a).json()["booking_id"]
    assert client.delete(f"/cancel/{booking_id}", headers=user_a).status_code == 200
    assert client.get("/bookings", headers=user_a).json() == []
    assert client.get("/bookings?include_cancelled=true", headers=user_a).json()[0]["status"] == "cancelled"
    with SessionLocal() as db:
        row = db.get(Booking, booking_id)
        assert row is not None and row.status == BOOKING_CANCELLED and row.cancelled_at is not None
    assert book(client, user_b).status_code == 201   # room is bookable again
    assert client.delete(f"/cancel/{booking_id}", headers=user_a).status_code == 409  # already cancelled


def test_admin_can_cancel_any_booking(client, user_a):
    booking_id = book(client, user_a).json()["booking_id"]
    make_user("admin@example.com", "Admin", is_admin=True)
    admin = login_headers(client, "admin@example.com")
    assert client.delete(f"/cancel/{booking_id}", headers=admin).status_code == 200


def test_guest_cannot_cancel_after_check_in_has_passed(client, user_a):
    with SessionLocal() as db:
        from models import User
        uid = db.query(User).filter(User.email == "a@example.com").one().id
        b = Booking(user_id=uid, room_id=101, start_date=TODAY - timedelta(days=1), end_date=TODAY + timedelta(days=2),
                    status=BOOKING_ACTIVE, price_per_night=1200, total_price=3600)
        db.add(b)
        db.commit()
        booking_id = b.id
    assert client.delete(f"/cancel/{booking_id}", headers=user_a).status_code == 409


# ---- expiry ----
def _insert(db, user_id, start, end, status=BOOKING_ACTIVE, room=101):
    b = Booking(user_id=user_id, room_id=room, start_date=start, end_date=end, status=status,
                price_per_night=1200, total_price=1200)
    db.add(b)
    db.commit()
    return b.id


def test_expiry_completes_only_finished_stays():
    with SessionLocal() as db:
        uid = make_user("x@example.com")
        past = _insert(db, uid, TODAY - timedelta(days=5), TODAY - timedelta(days=2))
        checkout_today = _insert(db, uid, TODAY - timedelta(days=1), TODAY, room=102)
        future = _insert(db, uid, TODAY + timedelta(days=3), TODAY + timedelta(days=5), room=103)
        cancelled = _insert(db, uid, TODAY - timedelta(days=9), TODAY - timedelta(days=8), status=BOOKING_CANCELLED, room=201)
        assert expire_finished_bookings(db, today=TODAY) == 1
        status = {i: db.get(Booking, i).status for i in (past, checkout_today, future, cancelled)}
    assert status == {past: BOOKING_COMPLETED, checkout_today: BOOKING_ACTIVE, future: BOOKING_ACTIVE, cancelled: BOOKING_CANCELLED}


def test_expiry_runs_when_listing_and_room_frees_up(client, user_a):
    with SessionLocal() as db:
        from models import User
        uid = db.query(User).filter(User.email == "a@example.com").one().id
        _insert(db, uid, TODAY - timedelta(days=5), TODAY - timedelta(days=2), room=102)
    # a stay that ended in the past no longer blocks the room ...
    assert next(r for r in client.get("/rooms?all=true").json() if r["id"] == 102)["is_available"] is True
    # ... and shows up as completed history
    listed = client.get("/bookings", headers=user_a).json()
    assert listed[0]["status"] == "completed"
