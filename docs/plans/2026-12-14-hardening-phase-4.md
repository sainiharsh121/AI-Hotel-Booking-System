# Hardening Phase 4 — Cleanup, Migrations, Docker secrets, Tests & Ops

**Date:** 2026-12-14
**Branch:** `hardening/auth-and-expiry` (Phase 1–3 isi branch par uncommitted hain; Phase 4 ke baad slices me commit karna hai)
**Pichla kaam:** Phase 1 (auth + JWT + argon2), Phase 2 (booking status / expiry / overlap), Phase 3 (CORS, headers, validation, rate limits) — 35 backend tests pass.

## Context

Phase 1–3 ke baad code secure hai, lekin deployment aur maintenance abhi weak hai:

- Schema badalne ke liye `backend/core/schema.py` ka **temporary** startup patch chal raha hai (Alembic nahi).
- `backend/app_flask_legacy.py` aur `backend/config.py` dead, insecure code hain (plain-text PIN auth). Sirf README/legacy import me zikr hai.
- `docker-compose.yml` me DB password hardcoded default hai, Postgres (5432) aur Redis (6379) host par khule hain, `version:` key obsolete hai, backend me healthcheck nahi, container root se chalta hai.
- **Frontend container kaam hi nahi karta:** `frontend/Dockerfile` nginx par static build serve karta hai (port 80), lekin compose `5173:5173` map karta hai aur `/api` proxy kahin nahi hai (Vite proxy sirf dev me hota hai).
- README purana hai: 4-digit PIN, demo user `harsh@example.com / 1234`, "tests need seeded DB", token auth "todo".
- Koi CI nahi, `/health` endpoint nahi (aapne pehle `/api/health` try kiya tha, 404 aaya), rate-limit/session helpers ke tests nahi.

**Goal:** ek fresh machine par `docker compose up` se secure, migrated, healthy stack chale; schema changes Alembic se ho; dead code hat jaaye; CI har push par tests chalaye.

## Scope

| # | Kaam | Priority |
|---|------|----------|
| 4.1 | Legacy Flask cleanup | Medium |
| 4.2 | Alembic migrations (`core/schema.py` replace) | High |
| 4.3 | docker-compose secrets + hardening | High |
| 4.4 | Frontend container + nginx (`/api` proxy, headers) | High |
| 4.5 | `/health` endpoint + backend healthcheck | Medium |
| 4.6 | Naye tests (Alembic, rate limiter, frontend session/api) | Medium |
| 4.7 | CI workflow (GitHub Actions) | Medium |
| 4.8 | README + docs update | Medium |

**Non-goals (Phase 5 candidates):** Redis-backed shared rate limiter, refresh tokens / httpOnly cookie sessions, email verification + password-reset by email, admin UI, LLM tool-calling.

## 4.1 Legacy Flask cleanup

- Delete `backend/app_flask_legacy.py` aur `backend/config.py` (sirf legacy file import karti hai — pehle `grep -rn "from config\|import config\|app_flask_legacy"` se dobara confirm karo).
- `backend/app.py` docstring se "legacy preserved" line hatao.
- README ke project tree se `app_flask_legacy.py` line hatao. `.claude/specs/01-MILESTONE.md` itihas hai — **chhod do**.
- Optional (local only, repo me tracked nahi): root par do venv hain, `.venv` aur `venv`. `.venv` hi use ho raha hai; `venv/` hataya ja sakta hai — user se poochh kar.
- **Verify:** `pytest` pass, `python backend/app.py` start ho, `git grep -i flask` me sirf docs/history bache.

## 4.2 Alembic migrations

**Design**

- `alembic` ko `requirements.txt` me add karo; `backend/alembic.ini` + `backend/migrations/` (env.py `database.py` ka engine/`Base.metadata` use kare, `DATABASE_URL` env se).
- **Revision 0001 – baseline:** original schema (user.password, booking without status/price) — purane databases isi se match karte hain.
- **Revision 0002 – hardening:** `core/schema.py` ka saara logic yahan aata hai:
  - user: `password_hash`, `must_reset_password`, `is_admin`, `created_at` add
  - booking: `status`, `created_at`, `cancelled_at`, `price_per_night`, `total_price` add
  - indexes `ix_booking_room_dates`, `ix_booking_status`
  - data step: legacy plain-text PIN NULL + `must_reset_password=TRUE`; booking price backfill
  - Postgres only (`op.get_bind().dialect.name`): `btree_gist` extension + `booking_no_overlap` exclusion constraint
  - legacy `user.password` column drop (data step ke baad)
  - `downgrade()` schema wapas karta hai (plain-text PIN wapas nahi aa sakte — docstring me likho).
- **Existing databases (dev Postgres jo `ensure_schema` se already upgrade ho chuka hai):** `alembic stamp 0002` — koi DDL dobara nahi chalega. Fresh DB: `alembic upgrade head`.
- `main.py` lifespan se `ensure_schema(engine)` hatao; `seed_data.py` aur `manage.py` bhi `ensure_schema` ki jagah "DB migrated hona chahiye" check/error dein (ya `alembic upgrade head` programmatically). `core/schema.py` delete.
- Docker backend start: entrypoint me `alembic upgrade head && uvicorn ...`.
- Tests: `conftest.py` abhi `drop_all + ensure_schema` karta hai → `Base.metadata.create_all` par shift (fast, SQLite), aur ek **alag** test jo fresh SQLite par `alembic upgrade head` chalakar models ke saath compare kare (`alembic check` / `compare_metadata`), taaki migration aur models drift na karein.

**Risks:** 0002 ko idempotent mat banao (stamp strategy kaafi hai) par SQLite/Postgres dono par chalna chahiye (`ALTER TABLE ... ADD COLUMN`, boolean defaults `FALSE`). Exclusion constraint pehle se overlapping rows hon to fail hoga — migration pehle overlap query chalakar saaf error de.

## 4.3 docker-compose secrets + hardening

- `version: '3.8'` hatao (obsolete warning).
- Secrets `.env` (root, gitignored) se; compose me **default nahi, required:** `${POSTGRES_PASSWORD:?set POSTGRES_PASSWORD in .env}`, `${JWT_SECRET:?...}`. `DATABASE_URL` compose me `POSTGRES_*` se bane (hardcoded `rajmahal_secure_pass` hatao). Postgres healthcheck me bhi variables use hon.
- Root `.env.example` banao (`POSTGRES_USER/PASSWORD/DB`, `JWT_SECRET`, `CORS_ORIGINS`, `ADMIN_EMAIL/PASSWORD`, `OPENAI_API_KEY`). `.gitignore` me `.env` already hai — verify.
- Backend service env: `ENV=production`, `JWT_SECRET`, `CORS_ORIGINS` (frontend ka asli origin), `DATABASE_URL`.
- Ports: Postgres/Redis ke host port **hatao** (ya `127.0.0.1:5432:5432`); sirf frontend (80/443) aur zarurat ho to backend expose.
- `backend/Dockerfile`: non-root user, `HEALTHCHECK`, `.dockerignore` (`.venv`, `__pycache__`, `*.db`, `.env`, `tests` optional).
- Redis: abhi code use nahi karta → compose me rakhein ya hatayein? **Default: rakho, host port band** (Phase 5 rate limiter ke liye).
- **Verify:** `docker compose config` (missing secret par error aaye), `docker compose up --build` → sab services healthy, `docker compose ps` me koi unhealthy nahi, host se `psql` port 5432 par connect na ho.

## 4.4 Frontend container + nginx

- `frontend/nginx.conf`: static files serve, SPA fallback (`try_files $uri /index.html`), `location /api/ { proxy_pass http://backend:5000/; }` (Vite ke `rewrite ^/api` jaisa), security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, **CSP** — images `images.unsplash.com` allow, `connect-src 'self'`).
- `frontend/Dockerfile`: `npm ci` (npm install ki jagah), nginx.conf copy, `EXPOSE 80`. Compose me `5173:80`, `depends_on: backend (healthy)`.
- Same-origin proxy ki wajah se CORS prod me lagbhag zaroori nahi — `CORS_ORIGINS` phir bhi explicit rakho.
- **Verify:** `http://localhost:5173` khulta ho, register → login → book → cancel docker stack ke through chale.

## 4.5 `/health` + healthcheck

- `GET /health` → `{"status":"ok","db":"ok"}` (`SELECT 1`), DB down ho to 503. Unauthenticated, rate limit nahi, koi version/secret leak nahi.
- Dockerfile/compose healthcheck isi par (`python -c "urllib.request.urlopen('http://127.0.0.1:5000/health')"` — curl image me nahi hai).
- Test: healthy → 200; DB fail simulate (dependency override) → 503.

## 4.6 Naye tests

- **Backend:** Alembic fresh-DB test (4.2), `RateLimiter` unit tests (window expiry, reset, retry_after), `/health`, startup `JWT_SECRET` rules (`ENV=production` bina secret → error, 32 se chhota → error) — config module subprocess/`importlib.reload` se.
- **Frontend (node:test, existing `frontend/tests/` pattern):** `session.js` (save/load/clear, corrupt JSON), `api.js` 401 → session clear + `UNAUTHORIZED_EVENT` dispatch (fetch mock), `getBookings()` bina token → `[]`.
- `pytest.ini` / `pyproject` me `testpaths`, aur backend tests ke liye warnings filter (httpx deprecation).
- **Manual browser walkthrough** (Phase 1–3 se baaki): register → login → book → my bookings → cancel; `sessionStorage` edit karne se koi data na khule; token expire hone par "Session Expired" toast.

## 4.7 CI (GitHub Actions)

`.github/workflows/ci.yml` (push + pull_request):

- **backend job:** Python 3.11, `pip install -r backend/requirements.txt`, `pytest`, `alembic upgrade head` fresh SQLite par, `pip-audit`.
- **frontend job:** Node 22, `npm ci`, `npm run lint`, `npm test`, `npm run build`, `npm audit --audit-level=high`.
- **docker job:** `docker compose config` + dono images build (push nahi).
- Note: filhaal GitHub MCP server ka token expire hai; CI file likhna local kaam hai, push/PR ke liye token ya `gh auth` theek karna hoga.

## 4.8 README / docs update

- Accounts section: PIN → password (8+ chars, letter + number), JWT.
- Seeding: demo user hataya; `ADMIN_EMAIL/ADMIN_PASSWORD`, `python manage.py set-password|make-admin`.
- Testing: "seeded DB chahiye" hatao (tests temp SQLite use karte hain); `alembic` commands.
- API table: `/me`, `/health`, `/rooms?check_in&check_out`, `/bookings` (scope, include_cancelled), auth header, error shape `{message}`, 401/403/404/409/429 semantics.
- Env vars table (`JWT_SECRET`, `ENV`, `CORS_ORIGINS`, ...), Docker section (secrets `.env`), roadmap me "Hashed passwords and token auth" tick, booking lifecycle (active → completed/cancelled) ek chhote diagram/section me.
- `docs/plans/` me is plan ka outcome note (kya karke kya mila) end me jodo.

## Order of work (har step independently commit)

1. 4.1 legacy cleanup
2. 4.2 Alembic (+ `stamp 0002` on dev DB, conftest shift, `core/schema.py` delete)
3. 4.5 `/health`
4. 4.3 + 4.4 compose, Dockerfiles, nginx (saath me test karna zaroori)
5. 4.6 tests
6. 4.7 CI
7. 4.8 docs

Suggested commits: pehle Phase 1–3 ko 3 logical commits me split (auth / booking lifecycle / api hardening), phir Phase 4 steps ek-ek commit.

## Decisions jo user se chahiye (default likha hai)

1. Legacy Flask file **delete** karein? — *Default: haan.*
2. Root `venv/` (duplicate) local par hatayein? — *Default: sirf poochhna, khud nahi hatana.*
3. Redis compose me rakhein? — *Default: rakho, host port band.*
4. Dev Postgres par `alembic stamp 0002` chalana theek hai? — *Default: haan (schema pehle se upgraded hai).*

## Verification (end-to-end)

1. `cd backend && ..\.venv\Scripts\python -m pytest` — saare tests pass (naye Alembic/health/limiter tests samet).
2. Fresh DB: `alembic upgrade head` (SQLite aur Postgres dono) → `alembic check` clean.
3. `docker compose up --build` bina `.env` secrets ke fail ho; secrets ke saath sab healthy; `http://localhost:5173` par poora flow chale; host se Postgres/Redis ports band.
4. `curl http://localhost:5173/api/health` → 200 (nginx proxy), bina token `/api/bookings` → 401.
5. `cd frontend && npm run lint && npm test && npm run build`.
6. `git grep -i "flask\|1234\|4-digit"` — code me kuch nahi, sirf history/docs.
7. CI workflow local `act` ya pehle push par green.

---

## Outcome (2026-12-14)

| # | Result |
|---|--------|
| 4.1 | `app_flask_legacy.py` and `config.py` deleted; `app.py` docstring and README tree cleaned. Root `venv/` left alone (asked, not removed). |
| 4.2 | Alembic added (`alembic.ini`, `migrations/`, revisions `0001` baseline and `0002` hardening, `core/migrate.py`). `core/schema.py` deleted; `main.py` only logs an error if the DB is behind; `seed_data.py` / `manage.py` refuse to run on an un-migrated DB. Dev Postgres stamped `0002`. 0002 checks for overlapping bookings before adding `booking_no_overlap` and fails with the offending ids. |
| 4.3 | Compose: no `version:`, no secret defaults (`POSTGRES_PASSWORD`, `JWT_SECRET` required), `DATABASE_URL` built from `POSTGRES_*`, Postgres/Redis/backend ports unpublished, healthchecks on every service, root `.env.example`. Backend image runs as non-root with a `HEALTHCHECK`; `.dockerignore` files added. |
| 4.4 | `frontend/nginx.conf` (+ `security-headers.conf`): SPA fallback, `/api/` proxy, CSP and other headers, 128 KB body cap, `X-Forwarded-For` overwritten. Dockerfile uses `npm ci`; compose maps `5173:80`. The backend runs uvicorn with `--proxy-headers` so per-IP limits see the real client, not nginx. |
| 4.5 | `GET /health` (200 / 503, no details leaked). |
| 4.6 | Backend: 35 -> 50 tests (migrations, health, rate limiter, JWT secret rules). Frontend: 82 `node --test` cases incl. `session.js` and `api.js`. `pytest.ini` added. |
| 4.7 | `.github/workflows/ci.yml`: backend (pytest, `alembic upgrade head` + `check`, pip-audit), frontend (lint, test, build, audit), docker (`compose config` + build). |
| 4.8 | README rewritten for passwords/JWT, Alembic, manage.py, env table, API table, lifecycle, security model, Docker. |

### Found and fixed on the way
- A blank `JWT_SECRET=` line (as in `.env.example`) overrode the generated random secret with an empty string, so dev tokens were signed with an empty key. `core/config.py` now always uses the checked secret (`tests/test_config.py`).
- `npm audit` reported 2 high advisories (vite, source-map-js); fixed with `npm audit fix`.

### Not verified here
- The Docker daemon was not running, so `docker compose up --build`, the nginx config and the Postgres branch of migration 0002 (`btree_gist` + exclusion constraint on an empty DB) were not exercised. `docker compose config` was.
- The dev Postgres still has the legacy `user.password` column (all values NULL); `alembic check` reports it. Drop with `ALTER TABLE "user" DROP COLUMN password;`.
- Manual browser walkthrough (register -> login -> book -> cancel, expired-token toast) not done.
