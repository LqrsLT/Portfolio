# project-refresh

## Why
Lars asked (2026-11-22) to bring the project list up to date: add Kalai and the RGB
lamp, drop the projects he no longer wants shown, fix the links after the GitHub rename
(LarsLT -> LqrsLT), and check his other repos for anything else worth adding.

## Approach
- All content lives in `db/init.sql`. Edit the seed, then re-seed the local DB so the
  running site shows it.
- Remove: ESRead, ESRead Android, ESCam, StringArt, copybot, Flux.
- Add: Kalai (rijschoolkalai.nl restyle), RGB LED Lamp, Game (Haskell platformer).
- Keep: Volumetric Display, This website, WorldMap, the Digitect internship.
- Renumber the seed ids 0..6 so the seed stays tidy. Nothing outside the DB keys on id.
- New skill rows: `php`, `haskell` (language), `wordpress` (tool).
- Rewrite the about intro, which named ESRead and ESCam.

## Steps
- [x] Projects, skills, links and bullets updated in `db/init.sql`
- [x] About intro rewritten
- [x] Local DB re-seeded, `/api/projects`, `/api/skills`, `/api/about` checked
- [x] Committed straight on `development`, as Lars asked. No feature branch.

## Decisions
- Extra repos: only Game was picked. MagicMirror, cARds and Logo were offered and
  declined. Coursework notes, GreenGitRepo, NothingDevelopment, Backlog and repos
  with a handful of commits were not offered.
- Kalai is a `project` row, not a `work` row. It links to the live site as well as
  the repo. The payment arrangement stays off the site.
- GitHub links stay even though every repo is private today; Lars makes public the
  ones he wants seen.
- Order: Kalai, RGB lamp, Volumetric Display, This website, Game, WorldMap.
- The RGB lamp is described as in progress, hardware stage. Matter control is the
  goal, not something it does yet.
- Skills that lose their last project (Kotlin, Jetpack Compose, LVGL, ESP-NOW, Go,
  WebAssembly, gRPC, Protobuf) stay in the table. The skills window already lists
  zero-use skills like Rust.

## Open questions
- An already seeded DB (the Pi, once released) does not re-run `init.sql`. It needs a
  reset or the same edits through the admin window.

## Notes
- The local DB was re-seeded by truncating only the content tables (about, skills,
  projects and its three child tables) and replaying those inserts from `init.sql` in
  one transaction. The admin account and the resume tables were left alone. The same
  trick works on the Pi.
