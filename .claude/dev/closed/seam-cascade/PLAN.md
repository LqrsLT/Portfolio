# seam-cascade — a seam at its limit should push the next one, not stop

## Why

Lars, 2026-08-01:

> when i make about and skill minimum size i cant enlarge about because skills cant
> get smaller even tho both about and skill can move down to make terminal smaller

This is a real bug, not a missing feature. The left column holds about, skills and
the terminal's reserved room, split by two seams (`left-top` between about and
skills, `left-bottom` between skills and the terminal room). Each seam clamps only
against its own two neighbours: `MIN_ROW` is 0.12 in `frontend/src/wm/grid.ts`.

So once skills is at `MIN_ROW`, dragging `left-top` down is refused, because the
only thing it knows how to do is eat into skills. It never considers that
`left-bottom` still has room to move, which would let skills keep its height and
give about the space it asked for.

```
  left column, skills already at minimum

   +-----------+          +-----------+          +-----------+
   |  about    |          |  about    |          |  about    |
   |           |          |           |          |           |
   +-----------+  drag    |           |  what    |           |
   |  skills   |  down    +-----------+  should  |           |
   +-----------+  --->    |  skills   |  happen  +-----------+
   |           |          +-----------+   --->   |  skills   |
   | terminal  |          |           |          +-----------+
   |  room     |          | terminal  |          | terminal  |
   +-----------+          +-----------+          +-----------+
                          refused today          left-bottom moved too
```

A tiling wm does this: push a seam far enough and the pressure carries down the
column until something genuinely cannot give.

## Approach

- **Resolve a seam drag against the whole column, not one pair.** A drag asks for a
  delta; the column applies as much of it as the pair can absorb and hands the
  remainder to the next seam in the direction of travel, recursively, until either
  the delta is spent or every region downstream is at `MIN_ROW`.
- **Clamping becomes a column-level answer.** `clampSeam` today takes one seam and a
  value. It needs to know the whole run of regions on that axis to answer honestly.
- **Only then is the drag refused**, when the total available slack downstream is
  zero. That is the case where the pointer should visibly stop.
- **Same rule on both axes.** Column seams have the same shape with `MIN_COLUMN` at
  0.15, and the detail layout has two of them (`columns-1`, `columns-2`), so the bug
  exists there too, just harder to reach.
- **Keyboard follows for free.** Arrow steps go through the same path as the pointer,
  so a 2 percent step at the limit cascades the same way.

## Steps

- [x] **1. A failing test first.** Left column, skills pinned at `MIN_ROW`, drag
      `left-top` down, assert about grows and the terminal room shrinks. It should
      fail on today's code.
- [x] **2. Cascade in `grid.ts`.** Pure functions over the weights arrays, no React,
      the way the rest of `wm/` is written. Slack of each region downstream, spend the
      delta in order, return the new weights.
- [x] **3. Wire the drag and the keyboard path to it**, both through the same
      `RESIZE_SEAM` action.
- [x] **4. Same treatment for the column axis**, including the two-seam detail layout.
- [ ] **5. Check it in a browser.** This is a feel bug as much as a logic bug: the
      seam has to keep up with the pointer while it cascades.

## Decisions

- **Cascade rather than lower `MIN_ROW`.** Making the minimum smaller would hide this
  case without fixing it, and would let a tile shrink to something unreadable.

## Open questions

- **Does the terminal's reserved room count as a region that can be pushed?** It is a
  template slot rather than a tile, and shrinking it below the terminal's own 260x160
  minimum would put the floating window outside its slot. Probably the cascade stops
  at the terminal slot's own minimum, which needs to be stated in one place rather
  than discovered.
- **Does the cascade reverse?** Dragging back up should presumably restore the
  downstream seams it pushed, and not doing so would make the gesture lossy.

## What was done, 2026-08-01

- `cascade()` and `slack()` in `grid.ts` are pure functions over the sizes and their
  floors. A drag spends its delta on the regions in the direction of travel, nearest
  first, and the region the seam is pulled away from keeps only what was actually
  freed.
- `seams()` now reports the honest range: `min` and `max` carry the slack of the
  whole run rather than of one pair, so the handle stops exactly where the column
  runs out. That fixed the drag and the keyboard together, because both already went
  through `clampSeam`, and it also fixed the `aria-valuemin`/`max` a screen reader
  reads out.
- `applySeam()` rewrites the weights for the whole run from the cascaded sizes, and
  rescales them so an empty column keeps its scale against the ones that changed.
- It takes a container now, and `RESIZE_SEAM` carries one. Without it the floors the
  cascade measures against are the proportional ones while the screen is using pixel
  minimums, so a seam would move in state and not on screen.
- Tests: three new ones in `grid.test.ts` (row cascade, the wall where everything is
  at its floor, and the column axis). Two older tests asserted the pair-only rule and
  now assert the cascade rule instead. 335 tests, `npm run build` and `npm run lint`
  green.

## Answers to the open questions

- **The terminal's reserved room is a region like any other.** It sits in the column
  as a real window, so `rowFloor` gives it the same 160px floor as the others and the
  cascade stops there. Nothing special was needed.
- **The cascade does not reverse.** Dragging back hands the room to the immediate
  neighbour rather than to whichever region got pushed, so down-then-up does not
  restore the column exactly. Undoing that would need the drag to remember what it
  pushed. Left as is deliberately, because it needs a browser to judge whether it is
  actually annoying.
