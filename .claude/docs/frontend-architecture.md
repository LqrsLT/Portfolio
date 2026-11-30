# Frontend architecture — the wm core

How `frontend/src/` is shaped after the remake, and the load-bearing choices behind
it. The build history is in `.claude/dev/closed/website-remake/`; the visual side is
in `design.md`.

```
frontend/src/
├── wm/                  # the wm core: pure TypeScript, zero React
│   ├── types.ts         #   WmWindow, Rect, window ids
│   ├── grid.ts          #   seats, frames, seams, the resize maths
│   ├── drag.ts          #   floating windows: move, resize, clamp
│   └── hash.ts          #   deep-link parsing
├── state/               # the wm reducer and its context, layout persistence
├── api/client.ts        # the single fetch module, typed responses
├── terminal/            # run.ts, search.ts: the command core, no DOM
├── Components/          # Desktop, Window, Bar, Terminal
└── windows/             # About, Projects, Skills, Cv, ProjectDetail: wm-ignorant
```

## Load-bearing choices

1. **The wm core is React-free.** Layout is a pure function and React renders its
   output. The core standing alone is part of the portfolio argument, and it is why
   the grid maths and the command core are testable without a DOM.
2. **Tiling is template-based.** Fixed grid-area templates per visible tile set,
   FLIP-animated between them. There is no general splitting tree, deliberately.
3. **Content windows are wm-ignorant.** `<Window meta>` wraps them; they fetch their
   own data and work standalone.
4. **The terminal is a pure command core with a thin React shell.** `run.ts` and
   `search.ts` are functions over the api types. This is what would make an ssh
   frontend mostly free, see `dev/proposed/site-over-ssh/` (parked on branch
   `parked/site-over-ssh`).
5. **No router.** One route. The url is a way in, not a mirror.
6. **TypeScript throughout**, `allowJs` off since phase 2.

## URL contracts

- `#<project-slug>` opens that detail on first render, and **the hash is cleared
  once spent**. Nothing writes it back. The grid holds up to three projects and the
  layout restores from storage, and a single slug cannot describe that.

## Persistence

Layout state goes to `localStorage` through `persist.ts`: a versioned key, every
field validated on the way back in, and an unreadable value treated as absent rather
than trusted.

## The testing lesson, worth keeping

Four unit-tested layers all passed while the window toss (now parked, see
`dev/proposed/world-map/`) did nothing end to end. Every test was pointed one layer
too low to notice. `Desktop.test.tsx` renders the real desktop for that reason.

The rule that came out of it: **a feature that does nothing on the developer's own
desktop is broken, not expected behaviour.** The same lesson is recorded in
`closed/website-remake/MAP.md` section 14.
