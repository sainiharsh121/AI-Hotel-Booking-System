# 🏨 Rajmahal Residency — AI Hotel Booking System

A full-stack hotel room booking and management web application for **Rajmahal Residency**, built with a **FastAPI** (Python) backend and a **React 19 + Vite** single-page frontend. It includes an AI-assistant layer that is designed so that booking never depends on an LLM being available.

> **Status:** The core booking flow (rooms, accounts with hashed passwords and JWT sessions, date-range reservations, cancellations) is working and hardened (see [Security](#-security-model)). The "AI agent" is **not an LLM yet**: `/ai/chat` matches keywords and returns canned room advice, and it cannot make or change a booking. LLM tool-calling, RAG (pgvector) and Redis caching are planned (see [Roadmap](#-roadmap)).

---

## 🛠️ Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, TanStack React Query, lucide-react, plain CSS design system |
| **Backend** | FastAPI, Uvicorn, SQLAlchemy 2, Pydantic 2 / pydantic-settings |
| **Database** | SQLite for local development (`backend/hotel.db`); PostgreSQL 16 + pgvector via Docker |
| **Cache / queue** | Redis 7 (provisioned in Docker Compose, not used by the code yet) |
| **AI** | Rule-based assistant today; OpenAI (`gpt-4o-mini`) integration planned |
| **Migrations** | Alembic (`backend/migrations/`) |
| **Testing** | pytest + FastAPI `TestClient` (backend), `node --test` (frontend) |
| **Infra** | Docker & Docker Compose, nginx, GitHub Actions CI |

---

## 🌟 Key Features

- **Rooms showcase** — 25 rooms across 5 categories (Single, Double, Suite, Deluxe, Family) with images, amenities, capacity and prices in ₹.
- **Search & filtering** — filter by room category, price range and an "Available only" toggle.
- **Reservation engine** — booking modal with automatic night count, live total price and date validation (check-out must be after check-in).
- **Accounts** — register and sign in with an email and a password (8+ characters, at least one letter and one number; stored as an Argon2 hash). A signed-in account is required to confirm a booking; guests are redirected to sign in and returned to their pending reservation afterwards.
- **My Bookings** — view your own reservations and cancel upcoming ones; cancelling frees those dates again. Finished stays show as *Completed*.
- **Four sections** — *Home*, *Rooms* (browse and book), *Sightseeing* and *AI Agent*, switched from the top navigation bar.
- **Gurgaon hotel comparison** — at the top of the Sightseeing page, a search box (keyboard-navigable, case-insensitive, tolerant of small typos) lists 15 Gurgaon hotels by name. Selecting one shows a side-by-side matrix against Rajmahal Residency on seven points: room availability, fast booking, AI booking agent, dishes, cleanliness, swimming pool and guest parking. It is a static front-end dataset (`src/data/gurgaonHotels.js`) with no backend calls. Most competitor fields still read *"Information not confirmed"* and every entry is flagged `verified: false`, so verify the data before presenting it as fact.
- **AI Agent chat** — a chat page backed by `POST /ai/chat`. Today it is keyword matching with canned replies about the five room types, plus a button that jumps to the suggested category. It answers questions only; it does not book. The replies hard-code prices and room numbers, so they must be updated by hand if room data changes.
- **AI assistant endpoints** — chat, room recommendation (by budget and party size) and room comparison. All are deterministic, so the hotel keeps working with no LLM configured. `OPENAI_API_KEY` is read but not used yet.
- **Polished UI** — luxury styling (Cormorant Garamond, Playfair Display, Outfit, Inter), reviews section, toast notifications and a server-status indicator.

---

## 📂 Project Structure

```
AI-Hotel-Booking-System/
├── backend/                         # FastAPI service
│   ├── main.py                      # App factory: CORS, security headers, error handlers, routers, expiry sweep
│   ├── app.py                       # Thin launcher (uvicorn -> main:app)
│   ├── database.py                  # SQLAlchemy engine / session (SQLite or PostgreSQL)
│   ├── models.py                    # ORM models: User, Room, Booking
│   ├── schemas.py                   # Pydantic schemas
│   ├── seed_data.py                 # Seeds 25 rooms and the optional ADMIN_EMAIL admin
│   ├── manage.py                    # CLI: set-password, make-admin
│   ├── alembic.ini, migrations/     # Schema migrations (0001 baseline, 0002 hardening)
│   ├── core/                        # config, security (argon2/JWT), rate_limit, errors, migrate
│   ├── routers/
│   │   ├── health.py                # GET /health
│   │   ├── rooms.py                 # GET /rooms
│   │   ├── auth.py                  # /register, /login, /me
│   │   ├── bookings.py              # /book, /bookings, /cancel/{id}
│   │   └── ai.py                    # /ai/chat, /ai/recommend, /ai/compare
│   ├── services/
│   │   ├── hotel_service.py         # Room listing and availability
│   │   ├── auth_service.py          # Registration and login
│   │   ├── booking_service.py       # Booking rules, overlap checks, cancellation, expiry
│   │   └── ai_orchestrator.py       # AI layer with deterministic fallbacks
│   ├── tests/                       # API, auth, booking, migration, health, rate-limit, config tests
│   ├── Dockerfile
│   ├── requirements.txt
│   └── .env.example                 # Environment variable template
│
├── frontend/                        # React + Vite SPA
│   ├── src/
│   │   ├── App.jsx                  # Top-level state and tab routing
│   │   ├── components/              # Navbar, HomePage, HeroSection, CategoryBox, RoomCard, KeyRack,
│   │   │                            # BookingModal, BookingsList, AuthPage, LocationSection, Toast,
│   │   │                            # SightseeingPage, AgentPage
│   │   │   └── hotel-comparison/    # HotelComparisonSection, HotelSearchBox, ComparisonMatrix, styles
│   │   ├── data/                    # gurgaonHotels.js (comparison dataset), sightseeing.js (draft places)
│   │   ├── lib/                     # hotelSearch, leadText, dates, rooms, agentRequest, queryClient
│   │   ├── services/api.js          # Centralized API client (calls /api/*, sends the bearer token)
│   │   ├── services/session.js      # Tab-scoped session (sessionStorage)
│   │   └── hooks/useHotelQueries.js # React Query hooks
│   ├── tests/                       # node --test suites: api, session, hotel search/data, lead text, agentRequest
│   ├── vite.config.js               # Dev server on :5173, proxies /api -> http://127.0.0.1:5000
│   ├── nginx.conf                   # Production: static files, SPA fallback, /api proxy, CSP
│   └── Dockerfile
│
├── docker-compose.yml               # Postgres (pgvector), Redis, backend, frontend
├── .env.example                     # Secrets for docker compose
├── .github/workflows/ci.yml         # Tests, migration check, audits, image builds
├── docs/plans/                      # Hardening plans and outcomes
├── .claude/specs/                   # Feature specs (e.g. Gurgaon hotel comparison)
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- **Python** 3.11+
- **Node.js** 22+ and npm
- *(Optional)* Docker Desktop for the Postgres/Redis stack

### 1. Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt

cp .env.example .env              # then edit: set DATABASE_URL (or remove it to use SQLite) and JWT_SECRET
alembic upgrade head              # creates / upgrades the schema
python seed_data.py               # 25 rooms (+ an admin if ADMIN_EMAIL / ADMIN_PASSWORD are set)
python app.py                     # http://127.0.0.1:5000
```

With no `DATABASE_URL` set, the API uses a local SQLite file (`backend/hotel.db`). Interactive API docs are available at **http://127.0.0.1:5000/docs** (disabled when `ENV=production`).

**Existing database from an earlier version?** One that already ran the Phase 1-3 startup upgrade: `alembic stamp 0002`. One still on the original schema: `alembic stamp 0001`, then `alembic upgrade head`. The upgrade erases legacy plain-text PINs; those guests set a password via sign-up or `manage.py set-password`.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                       # http://localhost:5173
```

The Vite dev server proxies `/api/*` to the backend on port 5000, so start the backend first. On some Windows setups the dev server listens only on `localhost`, so open `http://localhost:5173` rather than `127.0.0.1`.

### 3. Tests

```bash
cd backend && pytest                        # uses a throw-away SQLite file; no seeding needed
cd frontend && npm run lint && npm test && npm run build
```

The suite includes a test that runs `alembic upgrade head` on an empty database and fails if the migrations and the models drift apart. After changing `models.py`, generate a migration with `alembic revision --autogenerate -m "..."` (review it!) and check with `alembic check`.

### Accounts and administration
There is no demo account. Register in the app, or create an admin by setting `ADMIN_EMAIL` / `ADMIN_PASSWORD` before `python seed_data.py`. Maintenance commands (run from `backend/`):

```bash
python manage.py set-password guest@example.com   # prompts for the new password
python manage.py make-admin   guest@example.com
```

---

## ⚙️ Configuration

Set these in `backend/.env` (see `.env.example`):

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `ENV` | `development` | `production` requires `JWT_SECRET`, hides `/docs`, adds HSTS |
| `JWT_SECRET` | random per start | **32+ characters.** Required when `ENV=production`; without it sessions end on every restart |
| `ACCESS_TOKEN_MINUTES` | `60` | Lifetime of a login token |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma separated browser origins allowed to call the API |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | *(empty)* | Optional admin created by `seed_data.py` |
| `DATABASE_URL` | SQLite file | PostgreSQL URL for production-style setups |
| `REDIS_URL` | `redis://localhost:6379/0` | Reserved for caching / rate limiting |
| `OPENAI_API_KEY` | *(empty)* | Enables the LLM path once implemented |
| `AI_MODEL` | `gpt-4o-mini` | Model name for the AI layer |
| `AI_FALLBACK_ENABLED` | `true` | Keep rule-based fallback when the LLM is unavailable |

---

## 📡 REST API

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | – | Service status |
| `GET` | `/health` | – | `{"status":"ok","db":"ok"}`; `503` when the database is unreachable |
| `GET` | `/rooms` | – | Rooms (`?all=true` includes booked ones; `?check_in=&check_out=` computes availability for those dates) |
| `POST` | `/register` | – | Create an account (`name`, `email`, `password`); returns a token |
| `POST` | `/login` | – | Sign in (`email`, `password`); returns `{ token, user }` |
| `GET` | `/me` | Bearer | The signed-in account |
| `POST` | `/book` | Bearer | Book a room (`room_id`, `start_date`, `end_date`); the guest is taken from the token |
| `GET` | `/bookings` | Bearer | Your bookings (`?include_cancelled=true`; `?scope=all` is honoured for admins only) |
| `DELETE` | `/cancel/{booking_id}` | Bearer | Cancel one of your upcoming bookings |
| `POST` | `/ai/chat` | – | Assistant reply for a guest message |
| `POST` | `/ai/recommend` | – | Recommend rooms by `budget_max` and `guests` |
| `POST` | `/ai/compare` | – | Compare rooms by `room_ids` |

Send the token as `Authorization: Bearer <token>`. Dates use the `YYYY-MM-DD` format. Every error is `{"message": "..."}` with a meaningful status: `400`/`422` invalid input, `401` missing/expired token or bad login, `403` not allowed, `404` not found, `409` conflict (room already booked, stay already started), `413` body over 64 KB, `429` too many attempts (see `Retry-After`).

### Booking lifecycle

```
            book                      check-out date passes
 (none) ──────────▶ active ─────────────────────────────────▶ completed
                       │
                       └── cancel (before check-in) ──▶ cancelled   (dates are free again)
```

Availability is derived from the dates of *active* bookings, so a finished or cancelled stay never blocks a room. On PostgreSQL an exclusion constraint (`booking_no_overlap`) additionally makes double booking impossible at the database level.

## 🔒 Security model

- Argon2 password hashes, JWT bearer sessions (kept in `sessionStorage`, dropped when the tab closes), identity always taken from the token, never from the request body.
- Login lockout, registration and AI rate limits (in memory, per process; a Redis-backed limiter is a Phase 5 candidate).
- Explicit CORS origins, security headers, 64 KB body cap, strict request validation; nginx adds a Content-Security-Policy for the frontend.
- Secrets live in `.env` files that are git-ignored; compose refuses to start without them; Postgres and Redis are not published to the host; the backend container runs as a non-root user.

---

## 🐳 Docker

`docker-compose.yml` runs `postgres` (pgvector/pg16), `redis`, `backend` and `frontend` (nginx). Only the frontend is published to the host; it serves the built app and proxies `/api/*` to the backend. Postgres and Redis are reachable only inside the compose network.

```bash
cp .env.example .env     # then set POSTGRES_PASSWORD and JWT_SECRET (compose refuses to start without them)
docker compose up --build
# open http://localhost:5173   (health: http://localhost:5173/api/health)
```

On start the backend runs `alembic upgrade head` and `python seed_data.py` (idempotent), so the stack is ready without manual steps. Set `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` to create an admin. Use `CORS_ORIGINS` / `FRONTEND_PORT` if you serve the site from another origin or port.

---

## 🗺️ Roadmap

- [ ] LLM tool-calling in `AIOrchestrator` (OpenAI), keeping the rule-based fallback (`chat()` currently always returns the rule-based reply)
- [ ] Let the AI Agent prepare a booking for one-click confirmation (the stay-request parser in `src/lib/agentRequest.js` exists and is tested, but no page uses it yet)
- [ ] Generate chat replies from live room data instead of hard-coded prices
- [ ] Verify the Gurgaon hotel comparison data and the draft sightseeing content (`SIGHTSEEING_REVIEWED = false`)
- [x] Gurgaon hotel comparison on the Sightseeing page
- [ ] RAG over hotel content using pgvector embeddings
- [ ] Redis query caching and AI rate limiting
- [x] Date-range availability and booking lifecycle (active / completed / cancelled)
- [x] Hashed passwords and token-based authentication
- [x] Restricted CORS origins for production
- [x] Alembic migrations, CI, hardened Docker stack
- [ ] Redis-backed shared rate limiter, refresh tokens / cookie sessions, password reset by email

---

## 👨‍💻 Author

**Harsh Saini**
