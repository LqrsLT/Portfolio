# Phase 2 — feat/content-windows

Branch: `feat/content-windows` (already cut off `development` at `f9f4713`).
Scope from `DESIGN.md` build phase 2: api client, real content windows, error
states, hash deep links, backend cv endpoint, legacy pages and react-router
deleted, `allowJs` off.

## Global constraints

- Every fallible backend function returns `std::expected<T, E>`; exceptions stop
  at the pqxx boundary; route handlers map errors to a status with a neutral body.
- All SQL parameterized (`exec_params`). No string building, not even with `quote`.
- Backend files come in `.hpp`/`.cpp` pairs. Nothing `#include`s a `.cpp`.
- Frontend fetches go through `api/client.ts` only. Every call has a loading, an
  error and a retry path. Effects abort on unmount.
- ASCII-only source and UI strings. Icons from lucide-react at `size={16}`.
- Ends green: `npm run lint`, `npm run typecheck`, `vitest run`, `npm run build`,
  plus `docker compose build website-backend`.

## Decisions taken while planning (2026-07-31)

- **No new `cv` table.** `DESIGN.md` called for one, but `db/init.sql` already has
  `resume_contact`, `resume_languages`, `resume_profile`, `resume_experience`,
  `resume_experience_bullets`, `resume_education`, `resume_expertise`,
  `resume_references` holding real content. `GET /api/cv` aggregates those instead.
  Adding a parallel table would split the source of truth.
- **`/api/resume` is replaced by `/api/cv`**, not kept alongside. Its only consumer
  is the legacy CV page, which dies in this phase.
- **`GET /api/skills` becomes its own endpoint.** Today skills ride along inside
  `/api/about`; the skills window should not have to fetch the about payload.
- **Projects get a `slug` column** (unique, not null). The `#<project-slug>` deep
  link contract needs a stable identifier, and deriving it from `title` at runtime
  breaks the moment a title is edited.
- **The legacy query layer is rewritten, not extended.** `src/main.cpp` includes
  `database/queries.cpp`, which includes `database.cpp`; there are no headers, no
  `std::expected`, `exec1` throws straight through the handler on empty tables, and
  project sub-queries concatenate `txn.quote(pid)` into SQL. Every one of those is a
  hard-rule violation, and phase 2 touches all of it anyway.

## Tasks

### Task 1: Backend structure and error plumbing

**Files:** add `src/database/database.hpp`, `src/database/queries.hpp`; rewrite
`src/database/database.cpp`, `src/database/queries.cpp`, `src/main.cpp`; update
`CMakeLists.txt` sources.

- Header/impl pairs, `#pragma once`, Allman, snake_case functions, `_snake_case`
  members, PascalCase classes.
- `Database` keeps the singleton connection + mutex, but the accessor returns
  `std::expected<...>`: a connection that failed to open must not take the process
  down at first request. Connection string still assembled from env vars only.
- `enum class DB_ERRORS { CONNECTION_FAILED, QUERY_FAILED, NO_DATA }` inside the
  database header. `try`/`catch` wraps pqxx calls and nothing else.
- Query functions return `std::expected<nlohmann::json, DB_ERRORS>`; they do not
  know about crow.
- `main.cpp` maps errors to status: `NO_DATA` -> 404, everything else -> 500, body
  is a neutral `{"error":"..."}`. Log method, path and status, never the pqxx text.
- Add sources to `CPP_TEMPLATE_SOURCES` so `check-format` still covers them.

Verify: `docker compose build website-backend`.
Commit: `refactor: split the backend into headers and expected-returning queries`

### Task 2: Schema and endpoints

**Files:** `db/init.sql`, `src/database/queries.{hpp,cpp}`, `src/main.cpp`.

- `projects` gains `slug VARCHAR(100) NOT NULL UNIQUE`, seeded for every row.
- Endpoints after this task, all read-only GET:
  - `/api/about` -> `{intro, email}`
  - `/api/skills` -> `[{name}]` ordered by `sort_order`
  - `/api/projects` -> `[{slug, title, startYear, endYear, shortDescription,
    longDescription, imagePath, altImage, languages: [], links: [{label, url,
    type}]}]`, ordered by `sort_order`
  - `/api/cv` -> `{contact: {email, location, languages: []}, profile,
    experience: [{title, company, startYear, endYear, description, bullets: []}],
    education: [{degree, school, startYear, endYear}], expertise: [],
    references: [{name, title}]}`
- Project sub-rows (languages, links) fetch with `exec_params`; keys are camelCase
  and the legacy `item`/`adress` typos die here.
- Empty result sets return an empty array, not `NO_DATA`. `NO_DATA` is only for
  singleton rows (about, cv profile) that are genuinely missing.

Verify: `docker compose up -d --build website-db website-backend`, then curl each
endpoint and check status + shape. Reset the db first (`/db reset`) since the schema
changed.
Commit: `feat: add slug column, skills and cv endpoints`

### Task 3: The api client

**Files:** add `frontend/src/api/client.ts`, `frontend/src/api/types.ts`.

- One `request<T>(path, signal)` helper: relative `/api/...` only, checks
  `response.ok`, parses JSON, throws a typed `ApiError` with a friendly message.
  Network failure and non-ok both land in the same error path.
- Named wrappers: `fetchAbout`, `fetchSkills`, `fetchProjects`, `fetchCv`.
- Response interfaces in `types.ts`, mirroring task 2 exactly.
- Add `frontend/src/api/client.test.ts`: ok path, non-ok status, network throw,
  abort. Mock `fetch`, no server needed.

Commit: `feat: add the typed api client`

### Task 4: Fetch lifecycle hook

**Files:** add `frontend/src/state/useApi.ts`, `frontend/src/Components/Window/`
(loading + error subcomponents, colocated).

- `useApi(fetcher)` returns `{data, error, loading, retry}`, owns an
  `AbortController`, aborts on unmount, and never sets state after abort.
- Skeleton block and in-window error block with a retry button, both styled in the
  monoline language. Error copy is plain and human, no status codes in the UI.
- Test the hook's abort-on-unmount and retry behavior.

Commit: `feat: add the window fetch lifecycle hook and states`

### Task 5: Real content windows

**Files:** rewrite `frontend/src/windows/{About,Skills,Projects,ProjectDetail,Cv}.tsx`;
delete `frontend/src/windows/placeholder.ts`.

- Each window fetches its own data and renders skeleton -> content or error+retry.
- `Projects` lists real projects and calls `onOpen(slug)`.
- `ProjectDetail` takes the project from the list payload (no second request),
  renders description, languages and links. Unknown slug renders a clean message.
- `Cv` renders the timeline from `/api/cv` and keeps the PDF download button.
- `About` keeps the logo draw-in, text from the API.
- All DB content renders as text. No `dangerouslySetInnerHTML`.

Commit: `feat: wire the content windows to the api`

### Task 6: Hash deep links

**Files:** `frontend/src/Components/Desktop/Desktop.tsx`, `state/wmReducer.ts`.

- On load, `#<slug>` opens that detail tile; `hashchange` follows it afterwards.
- Opening/closing a detail writes the hash back without a history entry per click
  (`replaceState` for programmatic closes).
- Unknown slug is ignored and the hash cleared, never an error screen.
- Reducer tests for open-from-hash and unknown-slug.

Commit: `feat: open project detail from the url hash`

### Task 7: Legacy removal

**Files:** delete `frontend/src/Pages/`, `frontend/src/Components/{Navbar,IndexBox,
ProjectBox,Typing,Contact}/`; edit `frontend/package.json`, `frontend/tsconfig.json`.

- Remove `react-router-dom` from dependencies and the lockfile.
- `allowJs: false` in tsconfig; fold `vitest.config.ts` and root configs into
  typechecking (phase 1 carry-in).
- Check `frontend/src/images/me.png` for a remaining user before deleting it.

Verify: lint, typecheck, tests, build, and grep that no `.jsx` survives under `src`.
Commit: `chore: delete the legacy pages and react-router`

### Task 8: PDF and nginx

**Files:** `frontend/public/cv.pdf` (asset from Lars), `frontend/nginx.conf`.

- Serve the PDF as a static file; no backend involvement.
- Since the config is touched, add `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy` and gate CORS to the site's own origin. Keep the SPA fallback.

Commit: `feat: serve the cv pdf and add security headers`

### Task 9: Phase 1 carry-ins

From `PLAN.md`:

- Move DOM focus to the matching window section on `OPEN_DETAIL` / `CLOSE_DETAIL`
  so `state.focused` and real focus agree.
- Invariant test that every `TEMPLATES` entry has a slot for each of its tiles
  (`slots[id]!` currently trusts it).
- Reducer FOCUS-success path and clock midnight tests.
- `npx update-browserslist-db`.

Commit: one per item, they are independent.

### Task 10: Content pass (needs Lars)

The seed data is lorem ipsum with fake links, and `PLAN.md` still asks which
projects get featured and whether the contact address in `Bar.tsx` is right. Build
everything above against the current seed, then replace `db/init.sql` content in one
commit once Lars answers. Blocked on him, not on code.

### Task 11: Wrap-up

- Full suite fresh: lint, typecheck, tests, build, backend docker build.
- Tick phase 2 in `PLAN.md`, fold any new carry-ins into a phase 3 list.
- Never push. Ask Lars to push, then open the PR into `development`.

## Open questions

- Featured projects and imagery (carried from `PLAN.md`, task 10).
- Confirm the public contact address in `Bar.tsx`.
- Is there an existing CV PDF to drop in `frontend/public/`, or is it generated?
