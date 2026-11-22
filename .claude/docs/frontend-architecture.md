# Frontend architecture — the wm core and the world layer

How `frontend/src/` is shaped after the remake, and the load-bearing choices behind
it. The build history is in `.claude/dev/closed/website-remake/`; the visual side is
in `design.md`.

```
frontend/src/
├── wm/                  # the wm core: pure TypeScript, zero React
│   ├── types.ts         #   WmWindow, Rect, WorkspaceId, message shapes
│   ├── grid.ts          #   seats, frames, seams, the resize maths
│   ├── hash.ts          #   deep-link parsing
│   └── world/
│       ├── presence.ts  #   peer registry over BroadcastChannel
│       ├── sync.ts      #   cross-window selection
│       ├── popout.ts    #   window.open wrapper and pop mode
│       ├── toss.ts      #   the cross-window throw protocol
│       └── arrange.ts   #   which peer catches a throw
├── state/               # reducer contexts: registry, focus, workspace, world
├── api/client.ts        # the single fetch module, typed responses
├── terminal/            # run.ts, search.ts: the command core, no DOM
├── Components/          # Desktop, Window, Bar, Terminal
└── windows/             # About, Projects, Skills, Cv, Map: wm-ignorant
```

## Load-bearing choices

1. **The wm core is React-free.** Layout is a pure function and React renders its
   output. The core standing alone is part of the portfolio argument, and it is why
   the grid maths and the command core are testable without a DOM.
2. **Tiling is template-based.** Fixed grid-area templates per visible tile set,
   FLIP-animated between them. There is no general splitting tree, deliberately.
3. **Content windows are wm-ignorant.** `<Window meta>` wraps them; they fetch their
   own data and work standalone, which is what makes pop-out cheap.
4. **The terminal is a pure command core with a thin React shell.** `run.ts` and
   `search.ts` are functions over the api types. This is what would make an ssh
   frontend mostly free, see `dev/proposed/site-over-ssh/` (parked on branch
   `parked/site-over-ssh`).
5. **No router.** One route. The url is a way in, not a mirror.
6. **TypeScript throughout**, `allowJs` off since phase 2.

## URL contracts

- `#<project-slug>` opens that detail on first render, and **the hash is cleared
  once spent**. Nothing writes it back. Three systems disagree about what is open
  (the grid holds three, the layout restores from storage, a popped window holds its
  own shelf) and a single slug cannot describe that.
- `?pop=<windowId>` renders pop mode: that window full-bleed plus the world canvas.
  `?pop=detail:<slug>` opens one project in its own OS window. Slugs arriving this
  way are shape-checked, because a window id can now come from the url bar.

## The world layer

Each concern gets its own BroadcastChannel rather than one shared bus, so a listener
never sifts through traffic that is none of its business.

- **`presence.ts`** broadcasts `{id, kind, rect, held}` about 4 times a second. A
  peer that misses 3 beats or sends `leave` on pagehide is pruned. `held` carries the
  whole shelf as a validated, capped list of window ids, so any window can answer
  "is this project already open somewhere".
- **`sync.ts`** carries shared selection, both directions: picking a project focuses
  it on the map, picking a skill node opens the proving projects in window 1.
- **`toss.ts`** carries the throw, on its own `wm-toss` channel. Fire and forget: the
  catcher may have closed a frame ago, and waiting for a round trip would put latency
  in the middle of an animation that has to feel instant. Every field is validated on
  arrival, so junk on the channel cannot start a flight.
- **Handoff is by edge fraction, not screen coordinates.** A card leaving the right
  edge at 42% of the height enters the target's left edge at 42% of *its* height.
  This needs only an ordering, which every compositor can give.
- **The catcher interprets the payload.** A project thrown at a terminal is run as a
  command, at the map selects a node, at a project window joins its shelf. One
  message, several meanings, and every window kind stays itself.

## Degradation tiers

- **T0**, real screen coordinates (X11, XWayland, Windows, macOS): spatial connector
  lines on, and a throw can be aimed by direction.
- **T1**, bogus coordinates (native Wayland): detected by a runtime heuristic, with
  no manual override. Sync works fully, no spatial lines, and peers appear as named
  drop targets instead of being aimed at.
- **T2**, a single tab: the map lives in ws2. Mobile stays here and hides pop-out
  entirely.
- **No BroadcastChannel**: all multi-window UI is hidden.

`document.elementFromPoint` is feature-detected the same way, since jsdom and some
embedded webviews lack it.

## Persistence

Layout state goes to `localStorage` through `persist.ts`: a versioned key, every
field validated on the way back in, and an unreadable value treated as absent rather
than trusted. Hint seen-state rides the same pattern.

## The testing lesson, worth keeping

Four unit-tested layers all passed while the window toss did nothing end to end. The
throw needed real screen coordinates, the dev machine reports a fake `(0, 0)`, and
every test was pointed one layer too low to notice. `Desktop.test.tsx` now renders
the real thing over a fake channel, a fake observer and a stubbed clock.

The rule that came out of it: **a feature that does nothing on the developer's own
desktop is broken, not "expected T1 behaviour".** The same lesson is recorded in
`closed/website-remake/MAP.md` section 14, where the previous four bugs came from.
