# Architecture

Three services, wired by `docker-compose.yml` for dev. The Raspberry Pi runs the
same services from `deploy/pi.compose.yml`, behind a Cloudflare tunnel (see
`deploy/README.md`).

```
browser ──> frontend (nginx :3305)
              ├── static SPA (React build, SPA fallback to index.html)
              └── /api/* ──proxy──> backend (Crow :5000) ──> db (Postgres :5432)
```

## Frontend (`frontend/`)

- React 18 + Vite 7 + Tailwind 3, TypeScript. No router: the site is one route.
  `lucide-react` is the only runtime dependency. Structure and the wm core are in
  `frontend-architecture.md`; the visual side is in `design.md`.
- `npm run dev` serves on :3305 with `/api` proxied to `localhost:5000`
  (`vite.config.js`), so the dev loop runs against the real backend.
- Production: multi-stage Dockerfile — `npm run build`, then nginx serves `dist/`
  on :3305 and proxies `/api/` to `portfolio-backend:5000` (`nginx.conf`).
- Tooling: prettier (+ tailwind class sorting) and ESLint 9 flat config
  (`eslint.config.mjs`). `npm run lint`, `npm run format`.

## Backend (`backend/`)

- C++23, Crow (HTTP), libpqxx (Postgres), nlohmann_json. Deps via vcpkg manifest
  (`vcpkg.json`); CMake presets in `CMakePresets.json` (ninja-multi-vcpkg,
  build dir `builds/`; VS Code uses `build/`).
- Routes in `src/main.cpp`: `/api/about`, `/api/projects`, `/api/skills`, `/api/cv`,
  `/api/host`. `/api/cv` aggregates the `resume_*` tables; there is no separate `cv`
  table and `/api/resume` is gone. Everything stays read-only `GET`.
- DB connection config from env: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`,
  `DB_PASS` (set by compose). It connects as `portfolio_app`, a role with only the
  grants its queries need, never as the superuser.
- Admin login needs `ADMIN_TOTP_SECRET` as well as `ADMIN_USER` / `ADMIN_PASSWORD`:
  a base32 TOTP secret of at least 16 bytes, from the environment and never the
  database. Without a usable one the backend logs it at start and every login is a
  `500`. The code is checked in `src/admin/totp.cpp`, with pgcrypto doing the hmac.
  Sessions made before the second factor stay valid until they expire, so an
  existing database upgraded to it wants `DELETE FROM admin_sessions` once.
- The runtime image runs as `appuser`, not root.
- `/api/host` reports the kernel as `major.minor` only, so it does not name the
  exact build.
- **Published on `127.0.0.1:5000` only.** nginx reaches it by service name inside the
  compose network, so nothing is lost, and the api cannot be called directly from
  another machine. That matters because the login rate limit trusts `X-Real-IP`, and it
  only trusts it from `TRUSTED_PROXY` (the nginx service, resolved by name). A request
  from anywhere else is counted by the address it connected from.
- Docker build is self-contained: the Dockerfile clones + bootstraps vcpkg, builds
  Release, then copies the binary into a slim runtime image. Slow but zero-setup.
- Local build alternative: `cmake --preset ninja-multi-vcpkg && cmake --build
  --preset ninja-vcpkg-release` (needs the `backend/vcpkg` checkout, gitignored).

## Database (`db/`)

- Postgres 16 (alpine). Schema + seed in `db/init.sql`, applied on first container
  start via the compose volume mount (a schema change needs `docker compose down -v`
  to re-run, which wipes data).
- `db/init-role.sh` runs after it and creates `portfolio_app` with the password from
  `DB_PASS`. Like `init.sql` it only runs on a fresh volume, but it is safe to run by
  hand on an existing one: `docker compose exec portfolio-db sh
  /docker-entrypoint-initdb.d/02-role.sh`. A dev volume from before this needs that
  (or `/db reset`), or the backend cannot log in.
- Dev publishes 5432 on `127.0.0.1` only. Passwords come from `POSTGRES_PASSWORD`
  and `DB_PASS` in `.env`, both defaulting to `portfolio`.
- Tables: `about`, `skills`, `projects`, `project_skills`, `project_links`,
  `project_bullets` and the `resume_*` set. All the site's content lives here, so
  adding a project is a row, not a code change.
- **One vocabulary.** A tag on a project is a row in `skills`, joined through
  `project_skills`, so the skills window is derived from what projects actually use
  rather than declared separately. `skills.kind` is `language`, `tool` or `domain`.
  Domains are tagged on projects like the rest, so every chip with a count filters.
- **A job is a project row** with `kind = 'work'` and a `company`. The cv reads those
  rows and the projects window leaves them out, until a skill filter is on: then a job
  carrying every pick is listed too, or Java would filter to nothing. One row, two
  views, so they cannot disagree.

## Build and run

```bash
docker compose up -d --build             # full stack
docker compose up -d portfolio-db portfolio-backend && cd frontend && npm run dev   # dev loop
docker compose exec portfolio-db psql -U portfolio portfolio                      # db shell
```

## Deploy (`deploy/`)

- `pi.compose.yml` is what the Pi runs: no published ports, `internal_app_net` and
  `internal_db_net` internal, the frontend also on the external `shared_tunnel_net`
  that cloudflared lives on, `no-new-privileges` everywhere and a read-only backend.
  Its db volume is `website_pgdata`, not the old site's `portfolio_pgdata`.
- cloudflared is not in the repo. It stays in the Pi's local
  `docker-compose.override.yml` with its token. Command, `.env` and first-deploy
  volume steps are in `deploy/README.md`.

## CI (`.github/workflows/`)

- `build.yml` — frontend `npm ci && npm run build` + backend docker image build,
  on PRs and pushes to `development`/`main`.
- `tests.yml` — runs `npm test` if a test script exists (placeholder until the
  remake adds a test runner).
- `close-merged-plan.yml` — moves `.claude/dev/active/<slug>` to `closed/` when
  the matching `feat/<slug>` PR merges.
