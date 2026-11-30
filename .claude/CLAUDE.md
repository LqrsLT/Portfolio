# Portfolio — Lars's portfolio site

Personal portfolio website. React frontend, C++ API backend, Postgres for content.

**The site was remade over 2026-07.** It is now a window-manager portfolio: a tiled
fake desktop with a floating terminal. The legacy pages are deleted. Read
`.claude/docs/design.md` before any UI work and `.claude/docs/frontend-architecture.md`
before touching `frontend/src/wm/`. It went live on the Pi at larstokkie.com on
2026-11-30 (`.claude/dev/closed/release/`); `deploy/README.md` is how the Pi runs it.

**Parked, not deleted:** three features were built, then taken off `development`:
the ssh frontend and the terminal chat room (2026-11-22), and the map with its second
synced browser window (2026-11-30). Their code lives on `parked/site-over-ssh`,
`parked/terminal-chat` and `parked/world-map`, and their plans (with how to bring
them back) in `.claude/dev/proposed/`. Don't rebuild any of them from scratch.

## Quick context

- **Frontend:** React 18 + Vite 7 + Tailwind CSS 3 + react-router, in `frontend/`.
  Prettier (with the Tailwind class-sorting plugin) and ESLint are set up.
- **Backend:** C++23 with Crow + libpqxx + nlohmann_json, in `backend/`. Built with
  CMake + vcpkg (manifest `backend/vcpkg.json`, presets in `backend/CMakePresets.json`).
- **Database:** Postgres 16 in docker, schema seeded from `db/init.sql`
  (about, skills, projects tables).
- **Runtime:** `docker-compose.yml` runs db (5432), backend (5000), frontend
  (nginx on 3305, proxies `/api/` to the backend). Deploy target is a Raspberry Pi
  running the same compose stack.
- **Style enforcement:** `.clang-format` for C++ (LLVM base, Allman braces, 4-space
  indent, 100 col), prettier for the frontend. Both run automatically via claude-kit
  hooks after every edit.

## Where to read before acting

| Task type                    | Read first                                                         |
|------------------------------|--------------------------------------------------------------------|
| Understanding the project    | `.claude/docs/product.md`                                          |
| Any code change              | `.claude/rules/coding-style.md`, `.claude/rules/error-handling.md` |
| Frontend / UI work           | `.claude/rules/frontend.md`, then use the `frontend-design` skill  |
| API or database work         | `.claude/docs/architecture.md`, `.claude/rules/security.md`        |
| Touching secrets / env / SQL | `.claude/rules/security.md`                                        |
| Build / run / deploy         | `.claude/docs/architecture.md` (build and run section)             |
| Multi-session feature work   | `.claude/dev/` (lifecycle: `proposed/` → `active/` → `closed/`)    |

## Hard rules (do not violate)

1. **Naming and formatting are non-negotiable.** See `.claude/rules/coding-style.md`.
   Backend follows `.clang-format`; frontend follows prettier. Don't fight the hooks.
2. **Backend: all fallible ops return `std::expected<T, E>`** — see
   `.claude/rules/error-handling.md`. Exceptions stop at the boundary that owns them.
3. **All SQL is parameterized.** Never build a query by string concatenation.
   See `.claude/rules/security.md`.
4. **No secrets in code, git, or the frontend bundle.** Env vars only. Anything
   `VITE_`-prefixed ships to the browser — treat it as public.
5. **No new dependencies without explicit approval.** Check `frontend/package.json`
   and `backend/vcpkg.json` first.
6. **Always write plans to disk before executing.** For any task that needs a plan
   (multi-step work, refactors, new features, investigations with more than ~3 steps),
   write the plan as `.claude/dev/active/<slug>/PLAN.md` BEFORE starting implementation
   and update it as decisions are made. Feature notes move through
   `proposed/ → active/ → closed/` with `git mv`. See `.claude/dev/README.md`.
7. **Git.** Commit your own work in small units, one commit per unit, when done.
   One-line messages with a Conventional Commits type prefix (`feat:`, `fix:`) but no
   parentheses/scope, no emojis, no Claude co-author attribution. Never push. New
   feature → auto-branch off `development`. You may open PRs with `gh pr create`, but
   only from branches the human already pushed. See `.claude/rules/git.md`.
8. **Verification rule.** A frontend change ends with `npm run build` (and
   `npm run lint`) green. A backend change ends with a successful CMake build (or
   `docker compose build portfolio-backend`). Say so when reporting done.

## Build and run

```bash
# full stack (what the Pi runs)
docker compose up -d --build          # frontend :3305, backend :5000, db :5432

# frontend dev loop (hot reload, /api proxied to :5000)
docker compose up -d portfolio-db portfolio-backend
cd frontend && npm run dev

# backend local build (needs vcpkg; docker build is the no-setup alternative)
cd backend && cmake --preset ninja-multi-vcpkg && cmake --build --preset ninja-vcpkg-release
```

Slash commands available: `/dev`, `/build`, `/db`.

## Folder map (.claude/)

```
.claude/
├── CLAUDE.md          # this file — always loaded
├── README.md          # human-facing overview
├── settings.json      # shared (tracked) — perms, marketplaces, plugins
├── settings.local.json# personal (gitignored) — extra perms
├── agents/            # specialized subagents (code-reviewer)
├── commands/          # slash commands (/dev, /build, /db)
├── dev/               # feature notes: proposed/ → active/ → closed/
├── docs/              # project knowledge Claude reads
├── hooks/             # project-local hooks (shared ones ship via claude-kit)
├── marketplaces/      # consumes the claude-kit marketplace
├── plugins/           # repo-local plugins (currently none)
└── rules/             # hard coding rules
```
