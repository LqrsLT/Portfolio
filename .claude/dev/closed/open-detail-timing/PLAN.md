# open-detail-timing — a project tile waits a second before it draws

## Why

Lars, 2026-08-01: "opening a proj first makes space, waits a second and then it
animates, this is just to long and feels bad ui ux".

Clicking a project row does three things in sequence instead of one: the grid
reflows to make room (300ms), an empty hole sits there for over half a second, and
only then does the tile draw itself in (500ms). Well over a second from click to a
readable tile, and the middle third of it is dead air.

The reflow itself is not the problem. `design.md` calls it the design's signature
move and it should stay. What is wrong is that the new tile's entrance is queued
behind a delay that was never meant for it.

## The cause

`Desktop.tsx:453` (and `:411` for mobile) sets the entrance delay from the window's
absolute position in the list:

```js
'--wm-stagger': `${windows.indexOf(id) * 120}ms`
```

`Window.css` spends it as `animation-delay` on a 500ms `wm-window-in`, with
`animation-fill-mode: both`, so through the whole delay the tile holds its first
frame: `opacity: 0`, `clip-path: inset(0 100% 100% 0)`. Fully invisible, occupying
its seat.

`visibleWindows()` always begins with the five fixed windows (`ORDER` in
`wmReducer.ts:70`), and details are appended after them. So a detail tile can never
have an index below 5:

| opened project | index | delay  | drawn at |
|----------------|-------|--------|----------|
| first          | 5     | 600ms  | 1100ms   |
| second         | 6     | 720ms  | 1220ms   |
| third          | 7     | 840ms  | 1340ms   |

The stagger is a first-paint device: on load the five windows cascade in one after
another, which is the effect that was wanted. Nothing scoped it to first paint, so
every window opened afterwards inherits a delay computed from a queue it was never
part of. A tile opened by a throw is worse again, since `DesktopInner` already waits
`flightMs` before dispatching `OPEN_DETAIL`.

## Approach

- **Stagger belongs to first paint only.** A window that appears because someone
  clicked has nothing to wait its turn behind. Its delay is 0.
- **The entrance overlaps the reflow, it does not follow it.** The grid takes 300ms
  to open the seat; the tile should be drawing itself during those 300ms, so the two
  read as one movement rather than three beats.
- **500ms is a load-cascade duration, not a click-response one.** With the delay gone
  it is worth trying the entrance nearer the reflow's own 300ms, so the tile finishes
  about when the grid settles. Tune against the real page, not on paper.
- **Reduced motion needs nothing new.** The whole of `Window.css` already sits inside
  `@media (prefers-reduced-motion: no-preference)`, so these tiles keep appearing
  instantly for anyone who asked for that.
- **Closing is out of scope.** A detail tile still vanishes with no exit at all. That
  is the first item in `proposed/visual-polish/`, and it is taste, not a bug.

## Steps

- [x] **1. Scope the stagger to the windows present at first render.** Capture the
      window list once in a ref at mount; an id in that list keeps `index * 120ms`,
      anything else gets `0ms`. Both call sites, `Desktop.tsx:411` and `:453`.
- [x] **2. Check what a workspace switch does.** `Workspace1` unmounts when ws2 is
      showing, so coming back remounts every window and replays the cascade. Decide
      whether arriving at a workspace should cascade (probably yes, it is a fresh
      paint) and make sure the ref is captured per mount so it does.
- [x] **3. Retime the entrance.** With the delay gone, try `wm-window-in` at roughly
      the reflow's 300ms and watch a click at both breakpoints. The target is one
      motion, not a handoff.
- [ ] **4. Watch the throw path.** `DesktopInner` lands a caught project after
      `flightMs`; confirm the card's flight now hands straight over to the tile
      drawing in, with no gap between them.
- [x] **5. Test it.** `Desktop.test.tsx` renders the real desktop, so it can assert
      that a window opened after mount carries a zero delay while the five original
      ones keep their cascade. This is exactly the class of bug the remake's testing
      lesson is about: every layer was individually fine and the feel was wrong.
- [x] **6. Verify.** `npm run build` and `npm run lint` green.

## Decisions

- **Keep the stagger, do not delete it.** The load cascade is good and is the reason
  the mechanism exists. Only its scope is wrong.
- **Fix the delay before touching the duration.** The delay is the bug and it is a
  one-line change; the duration is taste and should be judged once the dead air is
  gone, not at the same time.

## Open questions

- Should a tile opened on demand use the same `wm-window-in` at all? An entrance that
  reads as "this is arriving now" may want to be a different shape from the one that
  reads as "the desktop is coming up", rather than the same keyframes run faster.

## What was done, 2026-08-01

- The mount window list is captured with `useState` in `Workspace1`, and `staggerFor`
  gives anything outside it `0ms`. State rather than a ref because the
  `react-hooks/refs` lint rule refuses a ref read during render, and this value is
  read while rendering.
- `Workspace1` unmounts on a workspace switch, so the capture happens again on the
  way back and arriving at a workspace still cascades. Step 2 needed no code.
- `wm-window-in` is 300ms now, matching the reflow, so a tile finishes about when its
  seat settles.
- `Desktop.test.tsx` covers both halves: the five windows up at first paint keep
  `0/120/240ms`, and a project opened by a click carries `0ms`. Against the old code
  that second assertion reports `600ms`, which is exactly the bug described above.
- `npm run build`, `npm run lint` and all 334 tests are green.

Step 4, the throw path, is a browser check rather than a code change: the flight
already waits `flightMs` before dispatching, and the tile now draws the moment it
lands. Confirm it during the release's browser pass.
