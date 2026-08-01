# Phase 4 - feat/world-map

Branch: `feat/world-map`, cut off `feat/terminal` rather than `development`, because
phase 3 is finished but not yet pushed or merged. It rebases onto `development` once
the phase 3 PR lands. Scope from `DESIGN.md` build phase 4: presence, sync, pop-out,
the map window and its graph, the CTA and mobile note, spatial lines, degradation
tiers.

## Global constraints

- The world layer is pure TypeScript under `wm/world/`, React-free and testable
  without a browser. Components subscribe, they do not own the protocol.
- Nothing multi-window is required to reach content. The map exists in-page on ws2;
  the second real window is an upgrade, and every node is also plain text in the
  projects window.
- Canvas work is rAF-gated and pauses on `document.hidden`.
- No new dependencies. The spring layout and the renderer are hand-rolled.
- ASCII-only source and UI strings. Icons from lucide-react at `size={16}`.
- `prefers-reduced-motion`: no spatial lines, no animated layout settle, no
  transitions. The graph renders in its settled position immediately.
- Ends green: `npm run lint`, `npm run typecheck`, `vitest run`, `npm run build`.

## Decisions taken while planning (2026-07-31)

- **Graph nodes are technologies, not the curated skills list** (Lars, 2026-07-31).
  The 14-row `skills` table and the per-project `project_languages` rows only partly
  overlap: matching them strictly would orphan Rust, Java, SQL, Bash/Shell, Linux and
  Git, and drop LVGL, Jetpack Compose, ESP-NOW, Matter, PostgreSQL, WebAssembly, gRPC
  and Protobuf from the graph. Using the languages themselves gives 9 project nodes
  and 16 tech nodes with every node connected, and invents nothing.
- **No `project_skills` table, and no backend change at all.** `DESIGN.md` planned
  the join table because it assumed skills were the nodes. `GET /api/projects`
  already returns each project's languages, so the graph is built from a payload the
  frontend fetches anyway. That also keeps a popped-out map self-sufficient, the same
  reasoning phase 2 used for `ProjectDetail`.
- **Selection is one shared value, not two.** `sync.ts` carries
  `{kind: 'project' | 'tech', id} | null`. Both windows read it and both can write
  it, which is all the two-way behaviour in `DESIGN.md` needs.
- **The spring layout runs to a settled position, then stops.** It is a pure
  function of the graph plus a seeded RNG, so the same graph always lays out the
  same way and a test can assert it. Live jiggle is not the point; the edges are.
- **Pop-out reuses the terminal's chrome button slot.** Phase 3 left the pop-out
  button out because the plumbing did not exist. It lands here for both terminal and
  map, from one `Window` prop.

## Tasks

### Task 1: Graph model and layout

**Files:** add `frontend/src/wm/graph.ts`, `frontend/src/wm/graph.test.ts`.

- `buildGraph(projects)` -> `{nodes, edges}`. A project node per project, a tech node
  per distinct language, an edge per project-language pair. Tech ids are slugified so
  they are stable and safe as map keys.
- `layout(graph, size)` -> node positions. Hand-rolled spring relaxation over a fixed
  iteration count from a seeded start, so it is deterministic and terminates.
- No canvas, no DOM. Tests cover node and edge counts from a fixture, id stability,
  determinism, and that every position lands inside the box.

Commit: `feat: add the project graph model and layout`

### Task 2: Presence

**Files:** add `frontend/src/wm/world/presence.ts` and its test.

- Each window broadcasts `{id, kind, rect, t}` on a BroadcastChannel, heartbeat about
  4 Hz, and a leave message on `pagehide`.
- A peer that misses 3 beats is pruned. Subscribers get the peer list on change.
- Feature detection: no BroadcastChannel means presence reports "unsupported" and
  every caller degrades rather than throwing.
- Tests drive it with a fake channel and fake timers: join, heartbeat, prune on
  silence, explicit leave, unsupported.

Commit: `feat: add cross-window presence`

### Task 3: Sync

**Files:** add `frontend/src/wm/world/sync.ts` and its test.

- One shared selection value over the same channel, last-write-wins with a counter so
  two windows cannot ping-pong.
- Subscribe, set, and a snapshot for a window that joins late.
- Tests: both directions, late join, and no echo of a window's own write.

Commit: `feat: add cross-window selection sync`

### Task 4: Pop-out

**Files:** add `frontend/src/wm/world/popout.ts` and its test; `main.tsx` reads
`?pop=`.

- `popOut(windowId)` wraps `window.open` with the `?pop=<id>` url, returns a result
  rather than throwing, and reports a blocked popup so the ui can say so inline.
- `readPopMode()` parses the query string and validates the id against the known
  window ids, ignoring anything else.
- Pop mode renders that window full-bleed with no bar and no grid.

Commit: `feat: add window pop-out and pop mode`

### Task 5: The map window

**Files:** add `frontend/src/windows/Map.tsx`, canvas renderer colocated.

- Fetches `/api/projects` through the api client with the usual skeleton, error and
  retry states.
- Canvas draws edges then nodes in the monoline language: thin strokes, accent for
  the selected node and its edges, labels in mono.
- Click a node to select it; selection goes through `sync.ts`. Selecting a project
  opens its detail tile in the main window, selecting a tech highlights the projects
  that use it.
- Keyboard: the canvas is not the only way in. A visually plain list of the same
  nodes sits beside it and is what screen readers and tab order use.
- rAF loop stops when settled and when `document.hidden`.

Commit: `feat: add the map window`

### Task 6: Workspace 2, CTA and tiers

**Files:** `frontend/src/Components/Desktop/Desktop.tsx`, bar chip, ws2 panel.

- ws2 replaces the placeholder: map maximized plus a panel explaining two-window mode
  with the open-second-window action.
- Tier detection: T0 real screen coords, T1 bogus coords (native Wayland) detected by
  peer positions never varying, plus a manual toggle in the ws2 panel, T2 single tab.
  Mobile stays T2 and hides pop-out entirely, with the "view on a PC" note.
- Spatial connector lines on a full-viewport canvas, T0 only, off under reduced
  motion.

Commit: `feat: wire workspace 2, the pop-out cta and the degradation tiers`

### Task 7: Wrap-up

- Full suite fresh: lint, typecheck, tests, build.
- Tick phase 4 in `PLAN.md`, record carry-ins for the release.
- Lars tests the Wayland tiers on his own Hyprland setup, which is the one thing
  no test here can cover.
- Never push. Ask Lars to push, then open the PR into `development`.

## Outcome (2026-07-31)

Tasks 1 to 6 are done and committed on `feat/world-map`. Verification at the end of
the phase: eslint clean, `tsc --noEmit` clean, 150 tests passing, `npm run build`
green, and the dev server serves both the desktop and `?pop=map`. No backend change,
so no CMake build was needed.

Decisions made during the work, beyond the planning ones above:

- **The bar chip CTA was dropped.** `DESIGN.md` asked for one, but the action now has
  two homes already: the pop-out button in the map's own window chrome, and the
  button in the ws2 panel next to the paragraph explaining what it does. A third
  entry point in a bar that already carries five modules would be clutter.
- **The tier heuristic tests for coordinates stuck at the origin**, not for
  "positions never vary while peers move" as `DESIGN.md` put it. Never leaving `0,0`
  is the actual native-Wayland signature, and unlike the original phrasing it can be
  decided from one window's own samples, which makes it testable without two
  browsers. The manual override in the ws2 panel covers anything the heuristic misses.
- **The map draws one frame per change; only the spatial lines run a continuous rAF
  loop.** The graph layout is settled before it is ever drawn, so redrawing it every
  frame would burn battery for an identical picture. Window positions, by contrast,
  change with no event to listen for, so the lines have to poll. Both stop when
  `document.hidden`.
- **The component is `MapWindow`, in `windows/Map.tsx`.** Naming the function `Map`
  shadowed the global `Map` inside its own module, which forced a `global.Map` to get
  the real one back.
- **Selection carries the tech slug, not the label.** `{kind: 'tech', id: 'cpp'}`
  rather than `'C++'`, so the value stays url-safe and stable if a label is edited.
- **`useIsDesktop` and `usePrefersReducedMotion` were extracted** from the media
  query logic Workspace1 had inline, since ws2 and the spatial lines need the same
  answers.

Not verified in a browser: no browser tools in this session, so the graph's visual
balance, the pop-out flow and the spatial lines are covered by tests and code review
only. The tier detection in particular wants a real two-window trial.

## Carried in

- The terminal pop-out button, deferred from phase 3, lands in task 4.
- `frontend/public/cv.pdf` still does not exist.
- `npm audit`'s 5 dev-time high advisories and the unpinned vcpkg clone in
  `backend/Dockerfile` are still open, both predating the remake.
