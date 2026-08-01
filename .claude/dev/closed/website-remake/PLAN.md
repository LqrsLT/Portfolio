# website-remake

## Why

The current site (Home with typing animation, Projects grid, CV page) looks and
feels dated, and the code predates the project's conventions. Remake it into a
portfolio Lars is happy to put on a CV.

## Approach

Decided 2026-07-21, spec in `DESIGN.md` (same folder): the site is a
window-manager portfolio — Hyprland-style tiled desktop in one tab, floating
terminal, and a synced second-browser-window "map" as the showpiece. The
infrastructure groundwork (claude-kit plugins, rules, CI, prettier/eslint,
clang-format) landed on `main` on 2026-07-21; build happens on `development` +
`feat/` branches per the phases in `DESIGN.md`.

## Steps

- [x] Decide visual direction — window-manager concept, riced dark + monoline
- [x] Decide page structure and content model — see `DESIGN.md`
- [x] Phase 1 `feat/wm-shell` — WM core, chrome, bar, mobile stacking, visual pass
- [x] Phase 2 `feat/content-windows` — api client, real windows, cv endpoint,
      legacy pages deleted, real content seeded. Done 2026-07-31; only the cv PDF
      asset is still missing, see `PHASE-2-content-windows.md`
- [x] Phase 3 `feat/terminal` — command core, all commands, floating draggable
      terminal, mobile collapse, bar toggle. Done 2026-07-31, see
      `PHASE-3-terminal.md`
- [x] Phase 4 `feat/world-map` — presence/sync/popout, map graph, tiers, ws2 panel
      and CTA, spatial lines. Done 2026-07-31, see `PHASE-4-world-map.md`.
      `project_skills` turned out not to be needed, see the decision below
- [ ] Release PR `development` → `main`, deploy to the Pi. Sequenced in
      `.claude/dev/active/release/PLAN.md`

## Decisions

- 2026-07-21: keep the stack (React + Vite + Tailwind 3, Crow backend, Postgres).
  Remake is design + content, not a rewrite of the plumbing. Tailwind 4 migration
  considered and parked; revisit only if the remake hits a v3 limitation.
- 2026-07-21: concept = window-manager portfolio. The site is a fake WM in one
  browser tab; content areas (about, projects, terminal, ...) are windows.
- 2026-07-21: layout behavior = hybrid, Hyprland's model. Tiled grid as the base
  (all content visible, tiles stack on mobile), one or two floating draggable
  windows on top (e.g. the terminal).
- 2026-07-21: multi-window layer on top: windows can pop out into real browser
  windows (`window.open`) sharing state via BroadcastChannel + `window.screenX/Y`
  polling. Bouncing-ball payload REJECTED (gimmick, doesn't sell Lars). Payload
  = "the map": an interactive skills-projects graph from the real DB, synced
  with the main window (select project -> map focuses; select skill -> project
  opens). Spatial connector lines between windows are the flourish, not the
  substance. Desktop gets an "open in second window" CTA; mobile gets a "view
  on a PC" note. Caveat to test early: native-Wayland browsers report bogus
  screen coords (Lars's own Hyprland setup; XWayland is fine).
- 2026-07-21: window model approved: ws1 tiles = about, projects (+detail tile
  on click), skills, cv; terminal = the one floating window; bar = waybar-style
  with contact links; no router, hash deep-links; mobile = stacked cards.
- 2026-07-21: skin = riced dark + monoline. Near-black background, Hyprland
  structure (gaps, slim bar, accent border on focus), chrome drawn in the logo's
  thin-stroke language with draw-in border animation. Mono for chrome, clean
  sans for content. Dark-first.

- 2026-07-21: CV = a window rendering CV content from the API, with a prominent
  PDF download button. One source of truth; terminal can `cat cv`.
- 2026-07-31: no separate `cv` table. The existing `resume_*` tables already hold
  the CV content, so `GET /api/cv` aggregates those and `/api/resume` is gone.
- 2026-07-21: remake is TypeScript. WM core (window registry, rects,
  BroadcastChannel message shapes) is where types pay off. `typescript` as dev
  dependency approved.
- 2026-07-21: terminal must work for non-technical visitors, children
  included. Plain-word commands are primary (`about`, `projects`, `cv`),
  everything clickable, unix forms (`ls`, `cat`) demoted to easter-egg
  aliases. No content is ever terminal-only.
- 2026-07-21: ASCII-only source and UI strings (editor confusable warnings on
  en dashes; no unicode glyphs as icons). Icons from `lucide-react`, approved
  as the single runtime dependency; hand-drawn SVG only where lucide has no
  fitting icon.
- 2026-07-31: the map graph's nodes are the technologies already attached to each
  project, not the curated `skills` table (Lars). The two lists only partly
  overlap, so matching them would orphan six skills and drop eight technologies.
  Consequence: no `project_skills` table and no backend change in phase 4, since
  `GET /api/projects` already carries the languages.

## Phase 2 carry-ins (from the phase 1 final review) - all done 2026-07-31

- Focus-model gap: `state.focused` is not synced to DOM focus on programmatic
  open/close (OPEN_DETAIL / CLOSE_DETAIL). Move DOM focus to the matching
  window section when content windows are rebuilt.
- Guard the `TEMPLATES` tiles/slots agreement (invariant test) next time
  templates change; `slots[id]!` currently trusts it.
- Fold `vitest.config.ts` and root configs into typechecking when `allowJs`
  flips off.
- Reducer FOCUS-success path and clock midnight cases: add the small tests.
- `npx update-browserslist-db` housekeeping.
- Do not copy icon snippets from the phase 1 plan: its Task 6 code used
  `size={14}`, contradicting the size-16 constraint (fixed on the branch).

## Phase 4 carry-ins (from phase 3) - done 2026-07-31

- The terminal pop-out button landed with `popout.ts`.
- `map` now switches to a real workspace 2.
- The terminal is not in the phase 1 layout templates, so the tiles do not make
  room for it. That is the intended Hyprland floating behaviour, but it means the
  terminal can cover a tile until it is dragged out of the way. Fixed 2026-07-31,
  see below.

## The terminal is permanent - 2026-07-31

Lars's call: the terminal opens with the page and cannot be closed, so it reads as
part of the desk rather than an optional panel.

- `terminalOpen` and the `OPEN_TERMINAL` / `CLOSE_TERMINAL` actions are gone from
  the wm reducer. `terminalPos` stays, dragging is unchanged.
- `WINDOWS.terminal.closable` is false, so the window chrome renders no close
  button. Pop-out is untouched.
- Escape inside the terminal no longer closes it, and no longer stops propagating,
  so it now reaches the desktop and closes the project detail tile.
- The bar's terminal icon focuses the terminal instead of toggling it, and lights
  up while the terminal holds focus.
- Mobile keeps the collapsible at the bottom of the stack, but it starts open.
- It also skips the `wm-window-in` reveal (`steady` on `Window`): a window that was
  never opened should not draw itself in behind the tiles on every page load.
- `Window` is `bg-bg` instead of `bg-transparent`. Tiles look the same against the
  page, but the floating terminal now hides what it covers rather than letting the
  tile underneath bleed through.
- The layout templates reserve its room. Both templates gained a `terminal` slot at
  the bottom of the left column (0.7 to 1.0 of the height), and about and skills
  shrank to pay for it, which is what the `DESIGN.md` sketch drew in the first
  place. `terminalSlot()` replaces `terminalSize()` and `terminalDefaultPos()`; the
  lower-left fallback with the 520x280 cap only runs for tile sets with no
  template. Still floating, still draggable, but it no longer starts on top of
  skills. A test asserts the slot overlaps no tile rect.

## The terminal earns its keep - 2026-07-31

Lars's objection, and it was correct: six of the eight listed commands were a second
route to something already on the page (`about`, `projects`, `skills`, `cv` mirror
their tiles, `open` mirrors a click, `map` mirrors the bar's `2`). Only `contact` had
no window of its own.

Fixed by giving it the one thing a grid cannot do, searching:

- `find <term>` (hidden alias `grep`) searches project titles, slugs, both
  descriptions and languages, skill names, and the cv's profile, jobs, bullets,
  schools and expertise. Sections with no hit are left out. Found projects print as
  clickable `open <slug>` rows.
- `projects --lang <name>` (or `-l`) filters by language, with an alias table so
  `cpp`, `py`, `js`, `ts` and `sh` find what the database calls them.
- Matching lives in `frontend/src/terminal/search.ts` as pure functions over the api
  types, so it is tested without a terminal or a network.

The other candidate, a `host` command over a new backend endpoint, was built the same
day. See `HOST-COMMAND.md` in this folder. `help` also stopped hiding the unix
aliases while that landed.

## Release carry-ins (from phase 4)

Everything below blocks or shadows the release PR into `main`, not any phase.

- **Nothing is verified in a browser.** Phases 3 and 4 were both built without
  browser tools, so the terminal, the map, the pop-out flow and the spatial lines
  have tests and review behind them but no human eyes. This is the biggest open
  risk in the remake.
- **The Wayland tier check is untested against reality.** T0/T1 detection is
  exactly the caveat `DESIGN.md` flagged on 2026-07-21, and only Lars's own
  Hyprland setup can settle it.
- `frontend/public/cv.pdf` still does not exist. The cv window's button and the
  terminal's `cv` command both link to it.
- Project imagery is still missing; `image_path` is empty for all nine projects.
- Lighthouse has never been run. `DESIGN.md` targets 90+ on all categories from
  the Pi.
- `npm audit`'s 5 dev-time high advisories and the unpinned vcpkg clone in
  `backend/Dockerfile`, both predating the remake.

## Open questions

- Project imagery: the nine featured projects have no screenshots yet
  (`image_path` is empty and the windows do not render images).
- The cv PDF asset for `frontend/public/cv.pdf` (Lars adds it, 2026-07-31).
