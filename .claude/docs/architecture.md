# Architecture

Three services, wired by `docker-compose.yml`. Deploy target is a Raspberry Pi
running the same compose stack.

```
browser ──> frontend (host :3305 -> nginx :3000)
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
  on :3000 and proxies `/api/` to `portfolio-backend:5000` (`nginx.conf`).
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
  `DB_PASS` (set by compose).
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
- Tables: `about`, `skills`, `projects`, `project_skills`, `project_links`,
  `project_bullets` and the `resume_*` set. All the site's content lives here, so
  adding a project is a row, not a code change.
- **One vocabulary.** A tag on a project is a row in `skills`, joined through
  `project_skills`, so the skills window is derived from what projects actually use
  rather than declared separately. `skills.kind` is `language`, `tool` or `domain`.
- **A job is a project row** with `kind = 'work'` and a `company`. The cv reads those
  rows, the map draws them, and the projects window filters them out. One row, three
  views, so they cannot disagree.

## Build and run

```bash
docker compose up -d --build             # full stack
docker compose up -d portfolio-db portfolio-backend && cd frontend && npm run dev   # dev loop
docker compose exec portfolio-db psql -U portfolio portfolio                      # db shell
```

## CI (`.github/workflows/`)

- `build.yml` — frontend `npm ci && npm run build` + backend docker image build,
  on PRs and pushes to `development`/`main`.
- `tests.yml` — runs `npm test` if a test script exists (placeholder until the
  remake adds a test runner).
- `close-merged-plan.yml` — moves `.claude/dev/active/<slug>` to `closed/` when
  the matching `feat/<slug>` PR merges.
