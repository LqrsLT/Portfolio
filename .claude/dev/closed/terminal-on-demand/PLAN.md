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

- [x] **0. Settle the reversal with Lars.** Tiled or floating, and closable or not.
      The rest of the plan forks on the answer.
- [x] **1. Bring back the open state.** `terminalOpen` in the reducer and the two
      actions, `closable: true`, the bar icon toggles again instead of focusing.
- [x] **2. Seat it on open** through `seatIn`, first free seat, next row when the
      current one is full.
- [x] **3. Remove the reserved slot** from both templates and give the height back to
      about and skills, if step 0 lands on tiled.
- [x] **4. Mobile.** It is a collapsible at the bottom of the stack that currently
      starts open. Default closed there too, or leave it, but decide rather than
      inherit.
- [x] **5. Re-check the `wm-window-in` reveal.** The terminal skips the draw-in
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

## Step 0, settled by Lars 2026-08-01

> it is a tile that can float just like about but can also be closed and opened,
> where about can never be closed and is always open

So: a tile, seated by the grid, with the float and tile buttons every other window
already has, plus a close button and a bar button that opens it again. The floating
drag is not lost, because floating is something any tile can already do.

## What was done

- **The plan's premise about a reserved slot was already stale.** There is no
  `terminalSlot()` anywhere: the grid rework in `window-toss` had already made the
  terminal an ordinary tile in `DEFAULT_COLUMNS`. So step 3 was only a matter of
  taking `terminal` out of the default column, and about and skills get that height
  back for free.
- `terminalOpen` is back in the reducer with `OPEN_TERMINAL` and `CLOSE_TERMINAL`,
  and `visibleWindows` filters the terminal out while it is closed.
- Opening seats it with `seatIn`, preferring column 0 and falling through to the next
  column when that one holds three, which is what the ask describes.
- `canHold` had a rule that an empty column takes nothing but a project. The terminal
  now counts too, through a named `opensColumn` helper, so a terminal opened while
  the first two columns are full lands in the third rather than nowhere at all. That
  case is reachable by dragging projects around, and without this it opened into
  invisibility.
- `closable: true`, so the window's own title bar closes it. The bar icon toggles and
  says which it will do, with `aria-pressed` for the state.
- **The open state is persisted.** Without it a reload would silently close the
  terminal, so `StoredLayout` carries `terminalOpen`, the key is `wm.layout.v2`, and
  the validator only accepts a stored `terminal` id when the flag says it was open.
- Mobile inherits all of it: the stack renders the visible windows, so the terminal
  is simply not in it until opened.
- Closing hands focus back to about, and opening an already open terminal only
  focuses it rather than seating a second one.

## Tests and verification

Six reducer cases (not there by default, first free seat, falls to the next column,
opens an empty column, closes cleanly, opens twice safely), two persist cases
(round trip, and a stored terminal ignored when it was closed), and two at the
Desktop level driving the real bar button and the window's own close button.
342 tests, `npm run build` and `npm run lint` green.

Some existing tests used the terminal as their floating and persistence subject
precisely because it was always present. They open it first now.

## Note on the draw-in, step 5

The terminal draws in with `wm-window-in` like any other window, because it renders
from the same list. On this branch it inherits a stagger delay from its index, which
is the bug `open-detail-timing` (PR #4) fixes. Once that merges, a terminal opened by
a click draws with no delay. Nothing to do here, but the two want to be looked at
together in the browser.

**This branch touches `grid.ts` and `Seams.test.tsx`, which PR #5 also touches.**
Expect a conflict in the seam tests depending on merge order: this branch changes the
left column from three windows to two, which moves where the row seam sits.
