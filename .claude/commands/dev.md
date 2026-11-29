---
description: Start the dev environment. Default is db+backend in docker with vite hot reload; pass "full" for the whole compose stack.
---

Default dev loop:

```bash
docker compose up -d portfolio-db portfolio-backend
cd frontend && npm run dev
```

Vite serves on http://localhost:3305 with hot reload and proxies `/api` to the
backend on :5000.

If `$ARGUMENTS` is `full` (or the user asked for the whole stack / "what the Pi
runs"), instead:

```bash
docker compose up -d --build
```

Then confirm all three containers are healthy with `docker compose ps` and report
the URLs. If the backend container restarts in a loop, check `docker compose logs
portfolio-backend` — usually the DB wasn't healthy yet or the env creds are wrong.
