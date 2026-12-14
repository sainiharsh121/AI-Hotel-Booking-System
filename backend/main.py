# backend/main.py
import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from core.config import settings
from core.errors import ServiceError
from core.migrate import is_up_to_date
from database import SessionLocal, engine
from routers import ai, auth, bookings, health, rooms
from services.booking_service import expire_finished_bookings

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("rajmahal.api")


def _sweep_expired_bookings() -> None:
    with SessionLocal() as db:
        expire_finished_bookings(db)


async def _expiry_loop() -> None:
    """Periodically move finished stays to 'completed'. Availability itself never
    depends on this loop (it is derived from dates), it only keeps statuses tidy."""
    while True:
        try:
            await asyncio.to_thread(_sweep_expired_bookings)
        except Exception:  # keep the loop alive whatever happens
            logger.exception("Booking expiry sweep failed")
        await asyncio.sleep(settings.EXPIRY_SWEEP_SECONDS)


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        if not is_up_to_date(engine):
            logger.error("Database schema is not at the latest revision - run `alembic upgrade head`.")
    except Exception:
        logger.exception("Could not check the database schema revision")
    task = asyncio.create_task(_expiry_loop())
    try:
        yield
    finally:
        task.cancel()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
    openapi_url=None if settings.is_production else "/openapi.json",
)


# ---- Error handling: every error reaches the frontend as {"message": ...} ----
@app.exception_handler(ServiceError)
async def service_error_handler(request: Request, exc: ServiceError):
    return JSONResponse(status_code=exc.status_code, content={"message": exc.message})


@app.exception_handler(HTTPException)
async def custom_http_exception_handler(request: Request, exc: HTTPException):
    content = exc.detail if isinstance(exc.detail, dict) and "message" in exc.detail else {"message": str(exc.detail)}
    return JSONResponse(status_code=exc.status_code, content=content, headers=getattr(exc, "headers", None))


@app.exception_handler(RequestValidationError)
async def validation_error_handler(request: Request, exc: RequestValidationError):
    first = exc.errors()[0] if exc.errors() else {}
    field = ".".join(str(p) for p in first.get("loc", []) if p != "body")
    reason = str(first.get("msg", "Invalid request")).removeprefix("Value error, ")
    message = f"{field}: {reason}" if field and not reason.endswith(".") else reason
    return JSONResponse(status_code=422, content={"message": message})


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"message": "Something went wrong on our side. Please try again."})


# ---- Middleware ----
@app.middleware("http")
async def limit_body_and_add_security_headers(request: Request, call_next):
    declared = request.headers.get("content-length")
    if declared and declared.isdigit() and int(declared) > settings.MAX_BODY_BYTES:
        return JSONResponse(status_code=413, content={"message": "Request body too large."})
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    response.headers.setdefault("Cache-Control", "no-store")
    if settings.is_production:
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    return response


# Bearer tokens travel in the Authorization header, not cookies, so credentials stay off.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(health.router)
app.include_router(rooms.router)
app.include_router(auth.router)
app.include_router(bookings.router)
app.include_router(ai.router)


@app.get("/")
def root():
    return {
        "status": "online",
        "service": "Rajmahal Residency API (FastAPI)",
        "version": settings.VERSION,
        "stack": "FastAPI + SQLAlchemy 2 + Pydantic 2 + PostgreSQL/SQLite"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=5000, reload=True)
