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
- [ ] Phase 4 `feat/world-map` — presence/sync/popout, map graph, tiers,
      `project_skills` schema
- [ ] Release PR `development` → `main`, deploy to the Pi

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

## Phase 4 carry-ins (from phase 3)

- The terminal has no pop-out button yet. `DESIGN.md` gives it one; phase 4 owns
  `popout.ts`, so the button lands with the plumbing.
- `map` switches to workspace 2, which is still the phase 4 placeholder.
- The terminal is not in the phase 1 layout templates, so the tiles do not make
  room for it. That is the intended Hyprland floating behaviour, but it means the
  terminal can cover the cv tile until it is dragged or closed.
- Still open from phase 2: `frontend/public/cv.pdf` does not exist (the `cv`
  command and the cv window both link to it), `npm audit`'s 5 dev-time high
  advisories, and the unpinned vcpkg clone in `backend/Dockerfile`.

## Open questions

- Project imagery: the nine featured projects have no screenshots yet
  (`image_path` is empty and the windows do not render images).
- The cv PDF asset for `frontend/public/cv.pdf` (Lars adds it, 2026-07-31).
