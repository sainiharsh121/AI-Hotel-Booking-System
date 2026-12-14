# backend/tests/test_migrations.py
"""Alembic migrations must build the schema the models describe, and upgrade old data safely."""
from datetime import date

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine, text

from core import migrate
from database import Base


@pytest.fixture
def scratch_engine(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'migrations.db'}")
    yield engine
    engine.dispose()


def _run(engine, action, revision):
    with engine.begin() as conn:
        action(migrate.alembic_config(conn), revision)


def test_upgrade_head_matches_models(scratch_engine):
    _run(scratch_engine, command.upgrade, "head")
    with scratch_engine.connect() as conn:
        diff = compare_metadata(MigrationContext.configure(conn), Base.metadata)
    assert diff == [], f"models and migrations have drifted: {diff}"
    assert migrate.is_up_to_date(scratch_engine)


def test_downgrade_to_base_and_back(scratch_engine):
    _run(scratch_engine, command.upgrade, "head")
    _run(scratch_engine, command.downgrade, "0001")
    with scratch_engine.connect() as conn:
        cols = {r[1] for r in conn.execute(text('PRAGMA table_info("user")'))}
    assert "password" in cols and "password_hash" not in cols
    _run(scratch_engine, command.downgrade, "base")
    _run(scratch_engine, command.upgrade, "head")
    assert migrate.is_up_to_date(scratch_engine)


def test_0002_erases_plaintext_pins_and_backfills_prices(scratch_engine):
    _run(scratch_engine, command.upgrade, "0001")
    with scratch_engine.begin() as conn:
        conn.execute(text("INSERT INTO \"user\" (id, name, email, password) VALUES (1, 'Old', 'old@example.com', '1234')"))
        conn.execute(text("INSERT INTO \"user\" (id, name, email, password) VALUES (2, 'NoPin', 'nopin@example.com', NULL)"))
        conn.execute(text("INSERT INTO room (id, room_type, price, is_available) VALUES (101, 'Single', 1200, 1)"))
        conn.execute(
            text("INSERT INTO booking (id, user_id, room_id, start_date, end_date) VALUES (1, 1, 101, :s, :e)"),
            {"s": date(2030, 1, 1), "e": date(2030, 1, 4)},
        )

    _run(scratch_engine, command.upgrade, "head")

    with scratch_engine.connect() as conn:
        users = {r[0]: r[1:] for r in conn.execute(text(
            'SELECT email, password_hash, must_reset_password, is_admin FROM "user"'))}
        booking = conn.execute(text("SELECT status, price_per_night, total_price FROM booking")).one()
        user_cols = {r[1] for r in conn.execute(text('PRAGMA table_info("user")'))}
    assert "password" not in user_cols, "legacy plain-text column must be gone"
    assert users["old@example.com"][0] is None and bool(users["old@example.com"][1]) is True
    assert bool(users["nopin@example.com"][1]) is False
    assert bool(users["old@example.com"][2]) is False
    assert tuple(booking) == ("active", 1200, 3600)
