"""Auth + booking-lifecycle hardening (replaces the old core/schema.py startup patch).

* user: argon2 `password_hash`, `must_reset_password`, `is_admin`, `created_at`
* booking: `status`, `created_at`, `cancelled_at`, price snapshot columns
* legacy plain-text PINs are erased (those users must set a password)
* PostgreSQL only: `booking_no_overlap` exclusion constraint (no double booking)
* the legacy `user.password` column is dropped

Downgrade restores the schema but NOT the PINs: they are gone for good (by design).

Revision ID: 0002
Revises: 0001
"""
from alembic import op
import sqlalchemy as sa

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

_user = sa.table(
    "user",
    sa.column("password", sa.String),
    sa.column("password_hash", sa.String),
    sa.column("must_reset_password", sa.Boolean),
)
_room = sa.table("room", sa.column("id", sa.Integer), sa.column("price", sa.Integer))
_booking = sa.table(
    "booking",
    sa.column("id", sa.Integer),
    sa.column("room_id", sa.Integer),
    sa.column("start_date", sa.Date),
    sa.column("end_date", sa.Date),
    sa.column("price_per_night", sa.Integer),
    sa.column("total_price", sa.Integer),
)


def upgrade() -> None:
    bind = op.get_bind()
    is_postgres = bind.dialect.name == "postgresql"

    # --- user ---
    op.add_column("user", sa.Column("password_hash", sa.String(255), nullable=True))
    op.add_column("user", sa.Column("must_reset_password", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("user", sa.Column("is_admin", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.add_column("user", sa.Column("created_at", sa.DateTime(), nullable=True))

    # --- booking ---
    op.add_column("booking", sa.Column("status", sa.String(12), nullable=False, server_default="active"))
    op.add_column("booking", sa.Column("created_at", sa.DateTime(), nullable=True))
    op.add_column("booking", sa.Column("cancelled_at", sa.DateTime(), nullable=True))
    op.add_column("booking", sa.Column("price_per_night", sa.Integer(), nullable=True))
    op.add_column("booking", sa.Column("total_price", sa.Integer(), nullable=True))
    op.create_index("ix_booking_room_dates", "booking", ["room_id", "start_date", "end_date"])
    op.create_index("ix_booking_status", "booking", ["status"])

    # --- data: erase plain-text PINs, force a password reset ---
    erased = bind.execute(
        sa.update(_user)
        .where(_user.c.password.is_not(None))
        .values(password=None, password_hash=None, must_reset_password=True)
    ).rowcount
    if erased:
        print(f"[0002] Erased {erased} legacy plain-text PIN(s); those accounts must set a new password.")

    # --- data: freeze the price of existing bookings ---
    rows = bind.execute(
        sa.select(_booking.c.id, _booking.c.start_date, _booking.c.end_date, _room.c.price)
        .select_from(_booking.join(_room, _room.c.id == _booking.c.room_id))
        .where(_booking.c.price_per_night.is_(None))
    ).all()
    for booking_id, start, end, price in rows:
        nights = max((end - start).days, 1) if start and end else 1
        bind.execute(
            sa.update(_booking)
            .where(_booking.c.id == booking_id)
            .values(price_per_night=price, total_price=price * nights)
        )

    # --- PostgreSQL: double booking is impossible at the database level ---
    if is_postgres:
        _assert_no_overlaps(bind)
        op.execute("CREATE EXTENSION IF NOT EXISTS btree_gist")
        op.execute(
            "ALTER TABLE booking ADD CONSTRAINT booking_no_overlap "
            "EXCLUDE USING gist (room_id WITH =, daterange(start_date, end_date, '[)') WITH &&) "
            "WHERE (status = 'active')"
        )

    # --- the legacy PIN column goes last, after the data steps ---
    with op.batch_alter_table("user") as batch:
        batch.drop_column("password")


def _assert_no_overlaps(bind) -> None:
    """The exclusion constraint cannot be created over conflicting rows: say which ones."""
    clashes = bind.execute(sa.text(
        "SELECT a.id, b.id, a.room_id FROM booking a JOIN booking b "
        "ON a.room_id = b.room_id AND a.id < b.id "
        "AND a.start_date < b.end_date AND b.start_date < a.end_date "
        "WHERE a.status = 'active' AND b.status = 'active' ORDER BY a.id LIMIT 10"
    )).all()
    inverted = bind.execute(sa.text(
        "SELECT id FROM booking WHERE status = 'active' AND end_date < start_date ORDER BY id LIMIT 10"
    )).all()
    problems = []
    if clashes:
        problems.append("overlapping active bookings (booking A, booking B, room): "
                        + "; ".join(f"{a}, {b}, room {r}" for a, b, r in clashes))
    if inverted:
        problems.append("bookings that end before they start (ids): " + ", ".join(str(r[0]) for r in inverted))
    if problems:
        raise RuntimeError(
            "Cannot add the booking_no_overlap constraint. Cancel or fix these rows, then re-run "
            "`alembic upgrade head`:\n  - " + "\n  - ".join(problems)
        )


def downgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute("ALTER TABLE booking DROP CONSTRAINT IF EXISTS booking_no_overlap")

    # The PINs were erased in upgrade() and cannot come back; the column returns empty.
    op.add_column("user", sa.Column("password", sa.String(128), nullable=True))

    op.drop_index("ix_booking_status", table_name="booking")
    op.drop_index("ix_booking_room_dates", table_name="booking")
    with op.batch_alter_table("booking") as batch:
        for column in ("total_price", "price_per_night", "cancelled_at", "created_at", "status"):
            batch.drop_column(column)
    with op.batch_alter_table("user") as batch:
        for column in ("created_at", "is_admin", "must_reset_password", "password_hash"):
            batch.drop_column(column)
