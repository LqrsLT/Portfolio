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
