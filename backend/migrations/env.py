# backend/migrations/env.py
from logging.config import fileConfig

from alembic import context

import models  # noqa: F401  (registers the tables on Base.metadata)
from database import Base, engine

config = context.config
if config.config_file_name is not None and config.attributes.get("configure_logger", True):
    fileConfig(config.config_file_name, disable_existing_loggers=False)

target_metadata = Base.metadata


def _configure(connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=target_metadata,
        # SQLite cannot ALTER most things in place; batch mode rebuilds the table there
        # and is a no-op on PostgreSQL.
        render_as_batch=connection.dialect.name == "sqlite",
    )


def run_migrations_online() -> None:
    # A caller (tests, core.migrate) may hand us its own connection.
    connection = config.attributes.get("connection")
    if connection is not None:
        _configure(connection)
        with context.begin_transaction():
            context.run_migrations()
        return
    with engine.connect() as connection:
        _configure(connection)
        with context.begin_transaction():
            context.run_migrations()
        connection.commit()


if context.is_offline_mode():
    raise SystemExit("Offline (--sql) migrations are not supported; run against a database.")
run_migrations_online()
