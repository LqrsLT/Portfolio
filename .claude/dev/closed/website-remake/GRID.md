# Columns grid

Started 2026-07-31, branch `feat/world-map`. Replaces the fixed templates in
`seams.ts`, which could only ever describe the two layouts they were written for.

Lars's model: three columns, each holding at most three windows, everything sharing
whatever space is left over. It is both more flexible and less code.

## Rules

- **Three columns, three windows each.** A column with fewer windows splits its
  height between the ones it has, so nothing has to be told to fill the space.
- **An empty column takes no width.** With the third column empty the other two are
  halves; with a project open they are thirds. Nothing special-cases the number.
- **The third column belongs to projects.** A project window opens there and goes
  nowhere else, so popping it out empties the column and the grid closes back up to
  two. No other window can be dropped there.
- **Widths and heights are weights, not fractions.** A column keeps its weight when a
  neighbour appears or disappears, so the layout does not jump around when the third
  column comes and goes. Seams move weight between two neighbours and leave the rest
  alone.
- **Dropping a floating window in** finds the column and the position its middle is
  closest to. A full column takes the drop by sending the window that was there to
  the slot the floating one left; with no such slot, the drop goes to the nearest
  column that has room instead.

Default: `[about, skills, terminal]`, `[projects, cv]`, `[]`. Same as it looks now,
so nothing moves until it is dragged.

## Seams

Derived, not declared:

- one column seam between each pair of neighbouring non-empty columns
- one row seam between each pair of neighbouring windows inside a column

A seam moves weight from one side to the other and keeps the pair's total, so
everything outside the pair stays where it is. Minimums stop a window being squeezed
to nothing: 15 percent of the width for a column, 12 percent of the height for a row.

## Settled while building, 2026-07-31

The rules above changed twice as Lars saw it working. Where they landed:

- **Any window may sit in any column that exists.** The third column is not reserved.
  What is still true is that only a project can bring an empty column into being, so
  the grid never grows a column nobody asked for. Once it is there, a tab can be
  dropped into it like anywhere else, and a project can be moved out of it.
- **Up to three projects open at once**, not one. Opening another no longer closes
  the one already open, so two projects can be read side by side without popping
  either out. A fourth drops the one that has been open longest, which keeps the
  click from ever doing nothing.
- **The url follows the project being looked at**, falling back to the last one
  opened, since with three open there is no single obvious answer.

**A window's place in the columns is left alone while it floats.** Popping out and
back in with no drag returns it exactly where it was, and nothing has to remember a
home slot. The columns are reconciled against what is tiled on every render, so a
window is never lost and a column never holds more than three.

**Render order is fixed and has nothing to do with the columns.** Re-ordering a keyed
element makes React re-insert the dom node, which restarts its css animation, so
moving a window between columns replayed its opening reveal. Everything is absolutely
positioned anyway, so the list is in a constant order and only the transform moves.

## The layout survives a refresh, 2026-07-31

Lars asked for the arrangement to be remembered, and offered a cookie library if one
was needed. It is not: this is client state the backend never reads, so cookies would
ride along on every `/api` request for nothing and bring a dependency with them.
`localStorage` under one key, `wm.layout.v1`, no new dependency.

- Saved: the columns, the column and row weights, every floating window's position
  and size, and which projects are open. Not the focused window or the workspace,
  which are about this visit rather than the arrangement.
- Written on a 400ms timer, because a drag dispatches on every pointer move and none
  of those need their own write.
- Read during the first render, not in an effect, so the grid never appears in the
  default arrangement and then jumps.
- **Everything read back is validated.** Stored state outlives deploys and a person
  can edit it by hand, so `parseLayout` checks the column count, drops unknown or
  duplicated windows, caps a column's length, throws away a project window whose
  project is not open, falls back to default sizes for weights that are not positive
  numbers, and puts back any window the stored layout lost. A blocked or full store
  costs the visitor their layout, not their visit.
- The key carries a version so a later change to the shape drops the old layout
  instead of half understanding it.

## Tasks

1. `frontend/src/wm/grid.ts` + test: the model above, `frames`, `seams`, `dropAt`.
2. `layout.ts` becomes the pixel layer over it, `seams.ts` goes away.
3. Reducer: `columns`, `columnWeights`, `rowWeights` replace `placement`.
4. Desktop and the Seams component follow.
5. Frontend suite, lint, build.
