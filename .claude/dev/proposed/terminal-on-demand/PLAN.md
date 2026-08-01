# terminal-on-demand — the terminal opens into a free row instead of always being there

## Why

Lars, 2026-08-01:

> terminal default closed, click top right button to open in a row where there is
> place, like if row 1 already has 3 items it should go to row 2 or 3

**This reverses a decision made on 2026-07-31.** `closed/website-remake/PLAN.md` records
"The terminal is permanent" as Lars's call: the terminal opens with the page and
cannot be closed, so it reads as part of the desk rather than an optional panel. That
work removed `terminalOpen`, `OPEN_TERMINAL` and `CLOSE_TERMINAL` from the reducer,
set `closable: false`, made the bar icon focus rather than toggle, and gave both
layout templates a reserved terminal slot that about and skills shrank to pay for.

Reopening it is fine, but it is a reversal and should be taken as one, because the
last change went to some trouble to reserve the terminal its room.

## What is actually being asked

Two things, and they are separable:

1. **Default closed, opened from a button.** Straightforward undo of the 2026-07-31
   change: bring back the open state and the toggle.
2. **Open into a row that has space.** This is the new part, and it is not what the
   terminal does today. Today it floats over the grid in a reserved slot. This asks
   for it to be seated in the grid like a tile, in the first column or row with a free
   seat, falling through to the next one when a row already holds `MAX_PER_COLUMN`
   (3, in `frontend/src/wm/grid.ts`).

Point 2 changes what the terminal *is*: a floating window becomes a tile. That is the
part worth deciding before any code.

## Approach

- **Reuse the seating that already exists.** `seatIn`, `canHold` and `dropAt` in
  `grid.ts` already answer "where does a window fit", including the
  `MAX_PER_COLUMN` limit. A terminal that seats itself is asking for exactly that,
  not for a new placement algorithm.
- **Drop the reserved slot if the terminal becomes a tile.** `terminalSlot()` exists
  so the floating terminal does not cover skills. A tiled terminal does not need it,
  and about and skills get their height back.
- **Keep pop-out working.** The terminal's own window and the toss protocol both
  address it by id, and neither cares whether it is tiled or floating.

## Steps

- [ ] **0. Settle the reversal with Lars.** Tiled or floating, and closable or not.
      The rest of the plan forks on the answer.
- [ ] **1. Bring back the open state.** `terminalOpen` in the reducer and the two
      actions, `closable: true`, the bar icon toggles again instead of focusing.
- [ ] **2. Seat it on open** through `seatIn`, first free seat, next row when the
      current one is full.
- [ ] **3. Remove the reserved slot** from both templates and give the height back to
      about and skills, if step 0 lands on tiled.
- [ ] **4. Mobile.** It is a collapsible at the bottom of the stack that currently
      starts open. Default closed there too, or leave it, but decide rather than
      inherit.
- [ ] **5. Re-check the `wm-window-in` reveal.** The terminal skips the draw-in
      animation today precisely because it was never opened. A terminal that opens
      on a click should draw itself in like any other window.

## Decisions

- Nothing settled yet. Step 0 is the decision.

## Open questions

- **Does the terminal keep its floating drag if it becomes a tile?** The two are not
  compatible: a tile is placed by the grid, a floating window by the pointer. Losing
  the drag is a real loss, since dragging the terminal around is one of the more
  convincing wm gestures on the page.
- **What happens when every row is full?** Three columns of three is nine seats. The
  answer is probably that it floats in that case, which would mean supporting both
  modes rather than picking one.
