# Known issues / gotchas

Living list. Add to it when something costs more than ten minutes.

- **`db/init.sql` only runs on a fresh volume.** Schema changes need
  `docker compose down -v` (wipes content) or a manual `psql` migration.
- **Backend docker build is slow.** It clones and compiles vcpkg deps from scratch
  (no cache mount). Fine for the Pi deploy cadence; painful for iteration — prefer
  the local CMake preset build during development.
- **Compose DB creds are dev defaults.** `portfolio/portfolio` in
  `docker-compose.yml` is deliberate for local dev; production overrides via env
  (see `rules/security.md` S1).
