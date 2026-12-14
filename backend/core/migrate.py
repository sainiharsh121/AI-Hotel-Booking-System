# backend/core/migrate.py
"""Helpers around Alembic: run migrations programmatically and check a database is current."""
import os

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory

_BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def alembic_config(connection=None) -> Config:
    cfg = Config(os.path.join(_BACKEND_DIR, "alembic.ini"))
    cfg.attributes["configure_logger"] = False
    if connection is not None:
        cfg.attributes["connection"] = connection
    return cfg


def head_revision() -> str:
    return ScriptDirectory.from_config(alembic_config()).get_current_head()


def current_revision(engine) -> str | None:
    with engine.connect() as conn:
        return MigrationContext.configure(conn).get_current_revision()


def is_up_to_date(engine) -> bool:
    return current_revision(engine) == head_revision()


def upgrade_to_head(connection=None) -> None:
    command.upgrade(alembic_config(connection), "head")


def require_up_to_date(engine) -> None:
    """For CLI scripts: refuse to touch a database whose schema is not current."""
    current = current_revision(engine)
    if current != head_revision():
        raise SystemExit(
            f"Database schema is at {current or 'no revision'}, expected {head_revision()}.\n"
            "Run `alembic upgrade head` from the backend/ directory first "
            "(an existing, already upgraded database: `alembic stamp 0002`)."
        )
