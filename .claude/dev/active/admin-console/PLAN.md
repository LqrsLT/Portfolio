# admin-console — add a project without editing SQL

## Why

Lars, 2026-08-01: "a managment screen i can use to add projects easily".

Today a project is a row in `db/init.sql` plus rows in `project_languages` and
`project_links`, and adding one means editing the seed and re-seeding the database.
`product.md` already claims content is data rather than markup, and it is, but there
is no way to edit that data except SQL.

## The thing to decide first

This is the first feature on the site that **writes**. Everything today is
`GET`-only, there are no accounts, and the security rules were written for a read-only
public site. A write path needs an answer for who is allowed to use it, and that
answer shapes everything else.

Three honest options, cheapest first:

| approach | what it costs | what it gets |
|---|---|---|
| a local-only CLI or script | almost nothing, no new surface | still not a screen, still on Lars's machine |
| admin UI on the Pi, not exposed publicly | a write API, bound to the LAN | a real screen, no auth to get wrong |
| admin UI behind real auth | sessions, hashing, rate limiting, a login page | usable from anywhere, and a genuine attack surface on a portfolio |

The middle one is probably the right size for a personal site. Worth saying out loud
that a public login page on a portfolio is a liability with no upside.

## Approach

Assuming the middle option:

- **Write endpoints live behind the same Crow backend**, `POST` and `PUT` and
  `DELETE` for projects, languages and links, every one of them returning
  `std::expected` like the rest of the backend.
- **Everything is parameterized**, no exceptions, and every field is validated for
  type and length before it reaches the database. The security rules already require
  both, and a write path is where they actually earn their keep.
- **Not reachable from the internet.** The reverse proxy in front of the Pi does not
  route the admin paths, so the only way in is from the LAN.
- **The UI is another window**, not a separate app. A wm-shaped site has an obvious
  place to put an editing surface, and it reuses the chrome, the api client and the
  error states that already exist.
- **`db/init.sql` stays the seed**, not the source of truth, once rows can be edited
  live. That is a real consequence: today the file and the database agree, and after
  this they can drift. Needs a dump-back path or an accepted answer that they drift.

## Steps

- [ ] **0. Pick the exposure model.** Nothing below is worth designing until this is
      settled.
- [ ] **1. Write endpoints** for projects, languages and links, with validation and
      neutral error responses.
- [ ] **2. The editing window**: list, add, edit, delete, with the failure states the
      frontend rules ask for.
- [ ] **3. Keep the proxy honest** so the admin paths are not routable from outside.
- [ ] **4. Answer the seed drift**, either a dump command that rewrites
      `db/init.sql` from the live database, or an explicit decision that the seed is
      only ever a first-run fixture.

## Decisions

- Nothing settled yet. Step 0 is the decision.

## Open questions

- **Is a screen actually what is wanted, or is the pain just the re-seed?** If
  editing the seed is fine but wiping and re-seeding the database is the annoying
  part, a migration path is a much smaller fix than an admin console, and it solves
  the real complaint.
- Does it need to edit about, skills and the cv too, or only projects? Only projects
  was the ask, but the same argument applies to all of them.

## Settled by Lars 2026-08-01

**Real auth, usable anywhere**, not the LAN-only middle option the plan recommended.
That is the largest of the three, and it means the login page is genuinely reachable
from the internet, so everything below treats it as an attack surface rather than a
convenience.

Two follow-up calls, because rule 5 forbids a new dependency without one:

- **bcrypt via pgcrypto**, cost 12. The extension ships with the postgres image, so
  `vcpkg.json` is untouched and the backend needs no crypto library. The password
  travels to the database as a query parameter, which inside the compose network is
  acceptable for this threat model.
- **Random token in a DB table**, not in-process. It survives a restart and a Pi
  reboot, and revoking is a DELETE.

## What was built

**Schema.** `admin_users` (bcrypt hash), `admin_sessions` (sha256 of the token, never
the token, plus an expiry) and `admin_login_attempts`. No account is seeded: the
backend makes the first one from `ADMIN_USER` and `ADMIN_PASSWORD` on start, and only
when the table is empty, so the password lives in the environment and never in git.

**`admin/auth.cpp`.** Login, logout, session lookup and cookie handling. Every
function returns `std::expected`, and pqxx exceptions stop at the same boundary the
read side uses.

**`admin/content.cpp`.** One `save_project` that creates or edits by slug in a single
transaction, and `delete_project`. Validation runs before anything is written: types,
lengths, the two enums, a slug pattern, year bounds, list caps, and link urls limited
to `http://` and `https://`. A tag that is not a real skill is a `400` rather than a
silent drop, which is the join from `content-model` earning its keep.

**Routes.** `/api/admin/login`, `/logout`, `/me`, `POST /projects` and
`DELETE /projects/<slug>`. Every write calls `signed_in()` first, and the replies are
neutral: a wrong name and a wrong password are the same `401`.

**Frontend.** An `admin` window, opened by typing `admin` in the terminal. It is
deliberately not in `help` or in the bar: it is not a feature of the site, and there
is no reason to advertise it. The window shows a login form until there is a session,
then the project form and the list. It uses the same `useApi` hook every other window
uses.

**Rate limiting, twice.** nginx caps `/api/admin/login` per address, and the backend
counts attempts per source over 15 minutes.

## The bug worth recording

The first version counted a login attempt inside the same transaction that checked
the password. A failed login returns `std::unexpected`, `in_transaction` skips the
commit, and the attempt record rolls back with it, so **twelve wrong passwords in a
row left the counter at zero and the limit never fired**. It is now its own
transaction that commits either way. Caught by testing the limit rather than reading
the code, and the test is in the verification below.

## Verification

Against a throwaway Postgres 16 with the real seed, and the real backend image:

- `me`, `POST /projects` and `DELETE /projects/<slug>` all return `401` with no
  session.
- A wrong password returns the same `401` as a wrong name.
- The cookie carries `HttpOnly`, `SameSite=Strict` and `Secure`.
- Rejected as `400`: a slug with spaces and capitals, a `javascript:` link url, and a
  tag that is not a skill row.
- A work row saved through the api reads back from `/api/projects` with its company
  and both tags, and appears in `/api/cv` alongside Digitect.
- Saving the same slug again edits in place rather than duplicating, and switching it
  from `work` to `project` replaces its tags.
- Twelve wrong passwords: ten `401` then `429`, and the good password is also `429`
  while the window is open.
- 339 frontend tests, `npm run build` and `npm run lint` green, backend image builds,
  `nginx -t` passes.

## Still open

- **Branched off `feat/content-model`, not `development`**, because it writes to the
  joined schema. It needs that PR merged first.
- **No admin tests in the frontend suite.** The reducer and terminal paths are
  covered; the window's forms are not. Worth adding if the window grows.
- **Skills, links and bullets have no editor of their own.** A project's tags are
  chosen from the existing skills, and adding a brand new skill is still a seed edit.
  That is the obvious next slice.
- **`ADMIN_USER` and `ADMIN_PASSWORD` must be set in `.env` on the Pi.** Without them
  no account is ever created and the window cannot be signed into.
