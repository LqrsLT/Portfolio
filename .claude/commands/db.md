---
description: Open a psql shell into the site database, or manage it. Pass "reset" to wipe and re-seed (destructive, confirms first).
---

Default: open an interactive shell (or run the user's query if they gave one):

```bash
docker compose exec portfolio-db psql -U portfolio portfolio
```

For a one-off query, prefer `-c`:

```bash
docker compose exec portfolio-db psql -U portfolio portfolio -c "SELECT title FROM projects ORDER BY sort_order;"
```

If `$ARGUMENTS` is `reset`: this wipes all content and re-runs `db/init.sql`.
**Always confirm with the user first** — then:

```bash
docker compose down -v portfolio-db 2>/dev/null || docker compose down -v
docker compose up -d portfolio-db
```

If the db container isn't running, start it first with
`docker compose up -d portfolio-db`.
