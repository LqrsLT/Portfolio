# Conventions

The hard rules live in `.claude/rules/` — this file is the map plus the soft
conventions that don't warrant a rule.

| Concern | Where |
| --- | --- |
| Naming, braces, comments | `rules/coding-style.md` (C++ R-rules), `rules/frontend.md` (F-rules) |
| Errors | `rules/error-handling.md` — `std::expected` backend, explicit fetch handling frontend |
| Secrets, SQL, XSS | `rules/security.md` |
| Branches, commits, PRs | `rules/git.md` — main/development/feat, one-line conventional commits |
| Plans | `.claude/dev/` — proposed → active → closed |

## Soft conventions

- Formatting is automated (clang-format + prettier via claude-kit hooks). If a diff
  is full of formatting noise, something is misconfigured — stop and fix that first.
- API responses are JSON built with nlohmann_json; snake_case keys, matching the DB
  column names.
- Frontend talks to the API with relative `/api/...` paths only.
- Ports: 3305 frontend on the host (nginx listens on 3000 in the container, which the Pi tunnel points at), 5000 backend, 5432 db. Don't move them casually; the
  Dockerfiles, nginx.conf, vite proxy, and compose file all agree on these.
- Tailwind class order is handled by the prettier plugin — never hand-sort.
