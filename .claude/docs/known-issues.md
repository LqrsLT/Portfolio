# Known issues / gotchas

Living list. Add to it when something costs more than ten minutes.

- **`main.cpp` includes `queries.cpp` directly.** The backend compiles a single TU;
  `database/` files are not separate compilation units. Works, but violates R2 —
  restructure during the remake, not before.
- **Legacy code predates the style rules.** The existing frontend (plain CSS files,
  mixed conventions) and backend don't follow `rules/`. Don't "fix" legacy files for
  style alone; they get replaced by the remake.
- **`db/init.sql` only runs on a fresh volume.** Schema changes need
  `docker compose down -v` (wipes content) or a manual `psql` migration.
- **Backend docker build is slow.** It clones and compiles vcpkg deps from scratch
  (no cache mount). Fine for the Pi deploy cadence; painful for iteration — prefer
  the local CMake preset build during development.
- **Compose DB creds are dev defaults.** `portfolio/portfolio` in
  `docker-compose.yml` is deliberate for local dev; production overrides via env
  (see `rules/security.md` S1).
