# backend/core/config.py
import logging
import os
import secrets

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
from dotenv import load_dotenv

basedir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(basedir, ".env"))

logger = logging.getLogger("rajmahal.config")


def _split_csv(value: str) -> list[str]:
    return [item.strip() for item in value.split(",") if item.strip()]


def _resolve_jwt_secret(env: str) -> str:
    secret = os.getenv("JWT_SECRET", "").strip()
    if secret:
        if len(secret) < 32:
            raise RuntimeError("JWT_SECRET must be at least 32 characters long.")
        return secret
    if env == "production":
        raise RuntimeError("JWT_SECRET must be set when ENV=production.")
    # Dev/test fallback: random per process. Tokens stop working after a restart,
    # which is the safe failure mode. Set JWT_SECRET in backend/.env to persist sessions.
    logger.warning("JWT_SECRET is not set - using a temporary random secret (sessions reset on restart).")
    return secrets.token_urlsafe(48)


_ENV = os.getenv("ENV", "development").strip().lower()
_JWT_SECRET = _resolve_jwt_secret(_ENV)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(case_sensitive=True)

    PROJECT_NAME: str = "Rajmahal Residency API"
    VERSION: str = "2.1.0"
    API_PREFIX: str = ""
    ENV: str = _ENV
    DATABASE_URL: str = os.getenv("DATABASE_URL", f"sqlite:///{os.path.join(basedir, 'hotel.db')}")
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")

    # AI & LLM settings (Isolated layer)
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")
    AI_MODEL: str = os.getenv("AI_MODEL", "gpt-4o-mini")
    AI_FALLBACK_ENABLED: bool = True

    # Authentication
    JWT_SECRET: str = _JWT_SECRET
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_MINUTES: int = int(os.getenv("ACCESS_TOKEN_MINUTES", "60"))

    # Throttling (in-memory, per process)
    LOGIN_MAX_FAILURES: int = 5
    LOGIN_WINDOW_SECONDS: int = 15 * 60
    REGISTER_MAX_PER_HOUR: int = 10
    AI_MAX_PER_MINUTE: int = 30

    # Booking rules
    MAX_STAY_NIGHTS: int = 30
    MAX_ADVANCE_DAYS: int = 365
    EXPIRY_SWEEP_SECONDS: int = 15 * 60

    # Request limits
    MAX_BODY_BYTES: int = 64 * 1024

    # CORS: explicit origins only (comma separated in the CORS_ORIGINS env var)
    CORS_ORIGINS: list[str] = _split_csv(
        os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    )

    @field_validator("JWT_SECRET", mode="after")
    @classmethod
    def _jwt_secret_is_the_resolved_one(cls, _value: str) -> str:
        # pydantic-settings also reads JWT_SECRET from the environment, so a blank
        # `JWT_SECRET=` line (as shipped in .env.example) would replace the generated
        # secret with "" and sign tokens with an empty key. Only the checked value counts.
        return _JWT_SECRET

    @property
    def is_production(self) -> bool:
        return self.ENV == "production"


settings = Settings()
