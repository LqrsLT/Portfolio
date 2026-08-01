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

- [ ] **1. A failing test first.** Left column, skills pinned at `MIN_ROW`, drag
      `left-top` down, assert about grows and the terminal room shrinks. It should
      fail on today's code.
- [ ] **2. Cascade in `grid.ts`.** Pure functions over the weights arrays, no React,
      the way the rest of `wm/` is written. Slack of each region downstream, spend the
      delta in order, return the new weights.
- [ ] **3. Wire the drag and the keyboard path to it**, both through the same
      `RESIZE_SEAM` action.
- [ ] **4. Same treatment for the column axis**, including the two-seam detail layout.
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
