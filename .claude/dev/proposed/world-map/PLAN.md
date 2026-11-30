# world-map - the map, a second synced window, and throwing projects between them

> **Parked 2026-11-30.** Built and working, then taken off `development` during the
> release browser pass. The code is on branch `parked/world-map`, at the merge of
> PR #4. To bring it back, on a branch off `development`:
> `git revert $(git log -1 --format=%h --grep='park the map' development)`, then fix
> the presence bug below before anything else.

## What it was

- **Workspace 2, the map**: a canvas graph of projects and the skills that prove
  them. Picking a skill lit up its projects, picking a project opened its tile.
- **A second real browser window** (`?pop=map`, `?pop=terminal`,
  `?pop=detail:<slug>`), kept in sync with the first over `BroadcastChannel`.
- **The throw**: drag or flick a project row towards another window and the card flies
  off one edge and lands on the facing edge of the other. The catcher decides what it
  means: a project window put it on its shelf, the map selected it, a terminal ran it.
- **The shelf**: a popped project window collected thrown projects, up to three.
- **Spatial lines**: thin connectors drawn between windows where the browser reported
  real screen positions.

## Why it was parked

Lars, 2026-11-30: the map did not do what he wanted, and two tabs showing the same
thing never really worked with this design. It is desktop only, needs a second window
and needs you to know it exists, so most visitors never met it. It was also the only
part of the site that depended on the browser and the compositor, and the release was
safer without it.

## What worked, and is worth keeping

- **Handoff by edge fraction, not screen coordinates.** A card leaving the right edge
  at 42% of the height enters the target's left edge at 42% of its height. This needs
  only an ordering of the windows, which every compositor can give.
- **The catcher interprets the payload.** One message, several meanings, and every
  window kind stays itself.
- **One `BroadcastChannel` per concern** (presence, sync, toss) instead of one bus, so
  no listener sifts through traffic that is not its business.
- **Fire and forget throws.** The catcher may have closed a frame ago, and a round trip
  would put latency in the middle of an animation that has to feel instant. Every
  field is validated on arrival.
- **Degradation tiers**, detected at runtime:
  - T0, real screen coordinates (X11, XWayland, Windows, macOS): spatial lines on, a
    throw is aimed by direction.
  - T1, bogus coordinates (native Wayland): sync works, no spatial lines, the other
    windows show as named drop targets instead.
  - T2, a single tab: the map lives in workspace 2. Mobile stays here.
  - No `BroadcastChannel`: all multi-window UI hidden.

## Known bug, fix first

Presence flapped about once a second (found 2026-11-30 on Lars's machine). Every
window beat every 250 ms and dropped a peer after 3 missed beats, so 750 ms of
silence. Browsers throttle timers in background tabs to at most once a second, so a
peer in a background tab kept dropping out and coming back. The hints, the
`2 windows, T1` line and the pop-out buttons cycled with it. Fix: allow a few seconds
of silence, and rely on the `leave` message sent on `pagehide` to drop a closed
window at once.

## If it comes back

The idea is sound, the setting was wrong. A tiled desk that already fits on one
screen gains little from a second copy of itself. Things that might fit better:

- A second window that shows something the first one cannot, instead of the same
  content in sync.
- The skills-to-projects link without a map: clicking a skill in the skills window
  highlights its projects in the list. Small, works on a phone, no second window.
- The throw as a party trick inside one tab, between floating windows, with no
  compositor in the way.

## What was removed

`wm/world/` (presence, sync, toss, throw, arrange, popout, tiers), `wm/graph`,
`useWorld`, `useThrowGesture`, the hints and `Hint`, `Map`, `mapRender`,
`SpatialLines`, `DropTargets`, `FlyingCard`, `CaughtCard`, pop mode and the shelf,
workspace 2 and the bar's workspace buttons, the `map` terminal command, and the
pop-out buttons on windows and project rows. `git diff development parked/world-map`
shows all of it.
