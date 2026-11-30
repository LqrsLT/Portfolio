# park-world-map

## Why

Lars, 2026-11-30, during the browser pass: the map did not do what he wanted, and two
tabs showing the same thing never really worked with this design. Remove it, keep the
idea. The pass also found presence flapping every second (hints, the peer list and the
pop-out buttons cycling), which goes with it.

## Approach

- `parked/world-map` holds the site as it was, at `efa95c3` (PR #4 merged), pushed.
- Removal on `chore/park-world-map`, PR into `development`.
- The idea gets a parked note in `dev/proposed/world-map/`: what it was, what worked,
  why it did not fit, the bug, and how to bring it back.

## What goes

- Workspace 2 and the bar's workspace buttons, the `map` window and terminal command.
- `wm/world/` (presence, sync, toss, throw, arrange, popout, tiers) and `wm/graph`.
- `useWorld`, `useThrowGesture`, the hints and the `Hint` component.
- `Map`, `mapRender`, `SpatialLines`, `DropTargets`, `FlyingCard`, `CaughtCard`.
- Pop mode (`?pop=`) and with it the shelf: a project window shows one project.
- The "open in a second window" buttons on windows and project rows, and
  `touch-none` on the project rows, which only existed so a throw did not scroll.

## What stays

- Floating a window out of the grid and tiling it back: that is the grid, not the
  second window.
- Up to three project tiles side by side, opened by clicking.
- The `#slug` deep link.

## Steps

- [x] `parked/world-map` created and pushed
- [x] Code removed
- [x] `design.md`, `frontend-architecture.md` and CLAUDE.md updated
- [x] Parked note in `proposed/world-map/`
- [x] Build, lint, typecheck, tests green (238 tests), checked in a browser at desktop and phone size
- [x] PR into `development`, merged as #5 on 2026-11-30
