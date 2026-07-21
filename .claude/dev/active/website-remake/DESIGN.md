# website-remake — design spec

Status: approved by Lars 2026-07-21. Companion to `PLAN.md` (decision log lives
there). This file is the source of truth for what gets built.

## Concept

The site is a window manager. One browser tab shows a Hyprland-style desktop:
content areas (about, projects, skills, cv) are tiled windows, the terminal
floats above the grid. The showpiece is a second real browser window, "the map",
that stays in sync with the main one — the multi-window trick from
browsertabs-talking, but carrying career evidence instead of a bouncing ball.

Hybrid layout is Hyprland's own model: tiled base, floating exceptions. The
single-tab site must stand entirely on its own; everything multi-window is a
desktop-only enhancement.

## Visual language

- Near-black background, dark-first. No light theme in v1.
- Window chrome drawn in the logo's language: thin white monoline strokes
  (1–2px), borders animate in like the logo's path-draw animation.
- Focus = single accent color as border glow. WM focus and keyboard focus are
  the same concept and the same indicator.
- Bar: slim, waybar-like. Monospace.
- Type: monospace for chrome (bar, titles, terminal), clean sans for content.
  Self-hosted subsets, no font CDN.
- UI strings are plain ASCII: no unicode symbol glyphs, no en/em dashes in
  source literals. Icons come from lucide-react (approved runtime dependency);
  hand-drawn inline SVG only where lucide has no fitting icon.
- Accent hue: decided in phase 1 during the visual pass (frontend-design
  skill), checked for AA contrast against the background before adoption.
- `prefers-reduced-motion`: no draw-in, no reflow animation, no animated
  spatial lines. Everything appears instantly.

## Window and content model

### Workspaces

- **ws1 "home"** — default. Tiles: about, projects, skills, cv. Terminal
  floating on top.
- **ws2 "map"** — the map window maximized in-page, plus a small panel
  explaining the two-window mode with the open-second-window action.

### Default layout (ws1, desktop)

```
┌ ● [1][2]  ~ lars                     mail · gh · 14:32 ┐

 ╔═ about ═══════════════╗  ╔═ projects ═══════════════╗
 ║ (logo draw-in)        ║  ║ ▸ ESRead                 ║
 ║ Hi, I'm Lars — ...    ║  ║ ▸ ESCam                  ║
 ╚═══════════════════════╝  ║ ▸ Buddy                  ║
 ╔═ skills ══════════════╗  ║ ▸ trading experiments    ║
 ║ C++ · React · ...     ║  ╚══════════════════════════╝
 ╚═══════════════════════╝  ╔═ cv ═════════════════════╗
 ╔═ terminal ══════ ⇱ ═══╗  ║ experience timeline      ║
 ║ $ █        (floating) ║  ║ [ ⤓ download PDF ]       ║
 ╚═══════════════════════╝  ╚══════════════════════════╝
```

### Windows

| window   | mode              | content source            | notes                                   |
|----------|-------------------|---------------------------|-----------------------------------------|
| about    | tiled, ws1        | GET /api/about            | logo draw-in lives here                 |
| projects | tiled, ws1        | GET /api/projects         | click item -> detail tile opens         |
| detail   | tiled, transient  | project from list payload | one at a time; opening another replaces |
| skills   | tiled, ws1        | GET /api/skills           |                                         |
| cv       | tiled, ws1        | GET /api/cv               | prominent PDF download button           |
| terminal | floating, ws1     | api client via commands   | draggable; pop-out button               |
| map      | maximized, ws2    | projects + skills + joins | also poppable to a real window          |

- Opening a project detail re-tiles the grid with a FLIP transition. The
  reflow animation is the design's signature move.
- Contact is not a window: bar modules (mail, GitHub) plus the terminal
  `contact` command.
- Chrome buttons, deliberately sparse — no minimize/maximize cosplay:
  - Close: only on detail (returns to base grid) and terminal (reopen via a
    bar icon). The four base tiles are not closable; the curated layout is
    the point, and nobody strands themselves away from the cv.
  - Pop-out: only where it earns it — terminal and map.

### Bar

Left: workspace switcher [1][2], hostname-style label. Right: contact links,
clock. On mobile the bar collapses to a sticky top strip with anchor pills.

### Terminal commands

Plain words first — the terminal must work for someone who has never seen a
shell, children included:

- Primary commands: `help`, `about`, `projects`, `cv`, `contact`, `map`.
- On open, the terminal prints a short welcome listing the commands. Every
  command name shown in terminal output is clickable and runs on click, so
  typing is never required.
- Unknown input answers with a friendly nudge toward `help`, not a unix error.
- Unix forms stay as easter-egg aliases for devs: `ls`/`ls projects`,
  `cat about`, `cat cv`, and `neofetch` (ASCII logo + site stack info).
- Commands resolve through a registry map; input is never evaluated. Handlers
  use the same api client as the windows.
- Rule: no content is reachable only through the terminal. Tiles and bar cover
  everything; the terminal is a bonus lens, never a gate.

### First load

Logo path-draw (~1s) in the about tile, window borders draw in staggered,
grid settles. Under reduced motion: instant.

### Mobile (below md)

Grid becomes stacked full-width cards in order about, projects, skills, cv.
A project detail card opens directly under projects and scrolls into view
(instant under reduced motion) so the tap and its result stay adjacent.
Terminal collapsed by default, tap to expand. Map and pop-out hidden; a quiet
note in the bar area says the two-window map wants a PC. Windows keep their
chrome look but nothing drags.

## Architecture

```
frontend/src/
├── wm/                  # WM core — pure TS, zero React, unit-testable
│   ├── types.ts         #   WmWindow, Rect, WorkspaceId, message shapes
│   ├── layout.ts        #   tiling: (visible windows, container) -> rects
│   └── world/
│       ├── presence.ts  #   peer registry over BroadcastChannel
│       ├── sync.ts      #   cross-window selection state
│       └── popout.ts    #   window.open wrapper + pop mode plumbing
├── state/useWm.ts       # one reducer context: registry, focus, workspace
├── api/client.ts        # the single fetch module, typed responses
├── Components/
│   ├── Desktop/         # grid + floating layer + bar + world canvas
│   ├── Window/          # chrome: border, title, close/pop-out, draw-in
│   ├── Bar/
│   └── Terminal/
└── windows/             # content: About, Projects, ProjectDetail, Skills,
                         # Cv, Map — WM-ignorant, fetch and render
```

Load-bearing choices:

1. WM core is React-free. `layout.ts` is a pure function; React renders its
   output. The core standing alone is part of the portfolio argument.
2. Tiling is template-based: fixed grid-area templates per visible-tile-set,
   FLIP-animated between them. No general splitting tree.
3. Content windows are WM-ignorant. `<Window meta>` wraps them; they fetch
   their own data and work standalone.
4. Terminal is a pure command core with a thin React shell.
5. No router. Single route; react-router is removed. URL contracts:
   `#<project-slug>` opens that detail tile on load (hashchange listener);
   `?pop=<windowId>` renders pop mode (that window fullbleed + world canvas).
6. TypeScript with `allowJs` during transition; legacy `.jsx` dies in phase 2
   and `allowJs` flips off.

### Backend changes

- New `cv` table in `db/init.sql` and `GET /api/cv` in the Crow backend.
  `std::expected` end to end, parameterized SQL, neutral error responses.
- `project_skills` join table lands with phase 4 (feeds the map's edges).
- CV PDF is a static file served by nginx; no backend involvement.
- Existing about/skills/projects endpoints survive unchanged. Everything
  stays read-only GET.

## World layer (the map)

### Mechanics

- `presence.ts`: each window broadcasts `{id, kind, rect, t}` on a
  BroadcastChannel. Heartbeat ~4 Hz, rect update per frame while moving.
  A peer missing 3 beats or sending leave (pagehide) is pruned.
- `sync.ts`: shared selection state, e.g. `{selected: project|skill|null}`.
  Both directions: selecting a project in the main window focuses it on the
  map and lights its skill edges; selecting a skill node on the map opens the
  proving projects in the main window.
- `popout.ts`: `window.open(url + '?pop=<windowId>')` on user click. The
  popped window is self-sufficient (fetches its own data); closing it prunes
  presence and the main grid re-tiles. Popup blocked (`window.open` returns
  null) shows an inline hint.
- Spatial flourish: with real screen coords (`window.screenX/Y` polled per
  frame, content offset estimated via `outerHeight - innerHeight`), connector
  lines bridge the physical gap between windows on a full-viewport canvas.

### The map window

Interactive graph of skills, projects, experience from the real DB. Hand-rolled
spring layout, ~20 nodes, canvas-rendered, no dependencies. It is a normal
in-page window (ws2, terminal `map`) first; the second real window is the
upgrade. Graph data always exists as text in the skills/projects windows, so
canvas is enhancement, never sole source.

### Degradation tiers

- T0: real screen coords (X11/XWayland, Windows, macOS) — spatial lines on.
- T1: bogus coords (native Wayland) — detected by a runtime heuristic
  (positions never vary while peers move) plus a manual toggle in the ws2
  panel. Sync fully works; no spatial lines.
- T2: single tab — map lives in ws2, no second window. Mobile stays here and
  additionally hides pop-out UI entirely.
- No BroadcastChannel support: all multi-window UI hidden.

### CTA

Desktop: bar chip "open the map in a second window". Mobile: the PC note.
Test the Wayland tiers early on Lars's own Hyprland setup.

## Cross-cutting

### Accessibility

- Semantic document under the chrome: tiles are `section`s in sane DOM order,
  bar is `nav`. Screen readers get a normal portfolio.
- Tab walks windows in logical order; accent border is the focus indicator.
- Terminal output is an `aria-live=polite` region; terminal is skippable.
- Contrast AA everywhere, accent verified against near-black.
- Reduced motion honored globally (see visual language).
- Approachable beyond devs: no unix knowledge assumed anywhere in the primary
  UI. The terminal speaks plain words (see terminal section); the WM metaphor
  stays decorative, never a prerequisite for finding content.

### Errors

- Per-window fetch lifecycle: skeleton -> content or in-window error with
  retry. Abort on unmount. No blank tiles.
- Frontend rules E7–E9 apply to every call through `api/client.ts`.

### Performance

- Runtime dependencies: lucide-react only (tree-shaken per icon);
  react-router removed. Fonts self-hosted subsets. Logo inline SVG.
- Canvas work rAF-gated, paused when `document.hidden`.
- Target Lighthouse 90+ on all categories, served from the Pi.

### Security

- Same-origin everything; no CDN or third-party requests.
- Terminal input resolves via registry lookup, never evaluated.
- DB content rendered as text (no `dangerouslySetInnerHTML`).
- Endpoints stay read-only GET with validated inputs and neutral errors.
- nginx gets the S7 headers when its config is touched.

## Build phases

Each phase is a `feat/` branch off `development`, PR back, independently
shippable, and ends with `npm run build` + `npm run lint` green (plus a CMake
build when the backend is touched).

1. **feat/wm-shell** — TS setup, wm core (types, layout, useWm), Window
   chrome, Desktop, Bar, placeholder content, mobile stacking, motion +
   reduced motion. Visual pass with the frontend-design skill; accent decided.
2. **feat/content-windows** — api client, real content windows, error states,
   hash deep links. Backend: cv table + endpoint, PDF static. Legacy pages
   and react-router deleted; `allowJs` off.
3. **feat/terminal** — floating terminal, command core, all commands.
4. **feat/world-map** — presence/sync/popout, map window + graph,
   CTA + mobile note, spatial lines, degradation tiers, `project_skills`.
5. Release PR `development` -> `main`, deploy to the Pi.

## Open questions

- Accent hue — owned by phase 1 visual pass.
- Featured projects and their imagery — owned by phase 2, needs Lars.
