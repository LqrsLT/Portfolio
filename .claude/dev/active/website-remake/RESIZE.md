# Resizable windows

Started 2026-07-31, branch `feat/world-map`.

Lars: "everything should be changable in size". The desktop drags and tiles but every
size is fixed, which is the last thing that gives the window manager away.

## Model

A tiling wm does not resize a window on its own, it moves the seam between two
windows and both change together. That is what this builds, plus free resize for the
one window that genuinely floats.

- **Tiles resize by their seams.** The gutter between two tiles becomes a drag
  handle. Moving it rewrites the fractions the template is built from, so neighbours
  keep meeting exactly at the gap. No overlap is possible, which is the whole reason
  to do it this way rather than a corner grip per tile.
- **The terminal resizes freely**, from a grip in its bottom right corner, because it
  floats above the grid and answers to nobody.

## Seams

The templates stop being literal fractions and become functions of named seams.

Base set (about, projects, skills, cv):

| seam          | axis | default | splits                     |
|---------------|------|---------|----------------------------|
| `columns`     | x    | 0.5     | left column / right column |
| `left-top`    | y    | 0.42    | about / skills             |
| `left-bottom` | y    | 0.7     | skills / terminal room     |
| `right-top`   | y    | 0.55    | projects / cv              |

Detail set adds a third column, so `columns` becomes `columns-1` (0.28) and
`columns-2` (0.62). `left-top`, `left-bottom` and `right-top` keep their names on
purpose: a seam the visitor already moved should stay moved when a project opens.

Every seam clamps against its neighbours so no region drops under 12 percent of the
axis, and the column seams keep 20 percent for each column.

## Decisions

- **Seam values live in the wm reducer** as `splits: Record<string, number>`, empty
  meaning "template defaults". One action, `RESIZE_SEAM`. Nothing is persisted across
  a reload; the curated layout is what a first visit should see.
- **Keyboard works** (frontend rule F4). Each handle is a `role="separator"` with
  `aria-valuenow` and arrow key steps of 2 percent, which is the standard window
  splitter pattern and the only way this is usable without a mouse.
- **The terminal keeps its own size** in `terminalSize`, null until the visitor
  resizes it, so the reserved slot stays the default. Minimum 260x160 so it cannot be
  shrunk into nothing, maximum the container.
- **Mobile does not resize.** Below the desktop breakpoint the layout is a stack and
  nothing drags today, seams included.

## Done 2026-07-31

Built as planned, with three things worth writing down:

- **Tiles stop animating while a seam is dragged.** They carry a 300ms
  `transition-all`, which made them trail the pointer by a third of a second.
  `Seams` reports drag start and end, and the wrapper drops the transition class for
  the duration. The transition is still there for the re-tile when a project opens,
  which is the animation that was worth having.
- **The terminal grip is pointer only**, so ctrl with an arrow resizes it from the
  keyboard, 24px a step, handled on the floating wrapper. Ctrl is free there, plain
  arrows belong to the terminal's own history.
- **`resizeTo` clamps against the window's position**, not just the container, so a
  terminal dragged to the right edge cannot be grown off screen.

The seam handles sit in the 16px gutter the grid already leaves, so no space had to
be found for them. They show a hairline in the accent colour on hover and focus.

## Rework 2026-07-31: float and tile, for every window

Lars, on seeing it: the terminal still floats from the start, it still resizes when
the seam under it moves, and floating should be a thing any window can do. The point
is rearranging - "move cv to be below about and terminal to be below projects".

New model, replacing the terminal special case:

- **Every window starts tiled**, terminal included. Tiled windows do not drag and do
  not resize on their own, only by their seams.
- **Any window can be popped out** to float: it drags and resizes freely and no seam
  touches it. Its slot stays empty while it is out.
- **A floating window pops back in** to the slot nearest to where it was dropped. If
  that slot is taken, the two windows swap: the sitting one moves to the slot the
  floating one left. That swap is the whole rearranging story.
- **Slots, not windows, are what the templates lay out.** `l1 l2 l3` down the left
  column, `r1 r2` down the right, plus `m1` for the project list when a detail is
  open. Slot ids are shared between templates, so a rearrangement survives opening a
  project.
- **Placement reconciles rather than trusting itself.** Every render assigns windows
  to slots: honour the placement where it still makes sense, fall back to each slot's
  default occupant, then drop leftovers into whatever is free. A stale or impossible
  placement can therefore never lose a window.
- **Two kinds of popping out**, and they keep different buttons: floating in the page
  (new) and opening a real second browser window (the existing map and terminal
  feature). Different icons, different labels.

## Rework done 2026-07-31

The terminal is no longer a special case anywhere:

- It starts tiled in `l3`, animates in with the same stagger as every other window,
  and has no `steady` prop or `.wm-window-steady` rule. Both are deleted.
- Mobile renders it as an ordinary `Window` in the stack, not a `<details>`.
- `windowContent` returns the terminal like any other content, so the desktop no
  longer branches on the id when rendering, only when sizing the mobile card.

**Several projects can be open at once.** A project window's id carries its slug
(`detail:esread`), so:

- Opening a project replaces only the project sitting in the grid. Popped out ones
  stay exactly where they are, which is what makes comparing two projects work.
- Opening one that is already open just focuses it.
- Closing takes an optional slug; without one it closes the one in the grid.
- The url hash follows the gridded project only. A floating project is a side view,
  not the page's identity.
- If the gridded project had been moved to another slot, its replacement inherits
  that slot.

`WINDOWS` as a fixed record is gone, replaced by `windowMeta(id)`, plus `windowKind`
and `detailSlugOf`. Templates seat windows by kind rather than by id, so a slot's
default occupant survives the slug being different every time.

## Three bugs found on screen, fixed 2026-07-31

- **Every button on a floating window was dead.** The title bar is both the drag
  handle and the row the buttons sit on, and `setPointerCapture` on pointerdown
  steals the click from the buttons inside it. So a window could be popped out but
  never put back or closed. `startsDrag()` now refuses to begin a drag when the press
  landed on a button, and focus moves before that check so clicking chrome still
  raises the window.
- **Popping out replayed the opening animation.** Tiled and floating windows were two
  separate render lists, so moving between them unmounted and remounted the window.
  They are one list now, keyed by window id, so the dom node survives the move. That
  also stops the terminal losing its scrollback when it is popped out, which was the
  same bug wearing a different hat.
- The mobile stack keeps its own branch, since switching breakpoints remounts anyway.

## Handles you can find, 2026-07-31

Lars: resizing was invisible until the pointer was already on it. Both handles now
show themselves at rest:

- **Seams** carry a short 2px bar in the middle of the gutter, `stroke/50`, 32px long.
  Hover grows it to 48px, turns it accent, and lights the hairline down the whole seam.
  A bar in the gutter cannot be mistaken for a window border, which a full-length
  hairline at rest would have been.
- **The floating grip** is 20px with two nested corner brackets instead of one, in
  `stroke/60`, accent on hover.
- Both get `title="drag to resize"`, so the pointer confirms it too.

## Tasks

1. `frontend/src/wm/seams.ts` + test: templates as seam functions, `seamsFor`,
   `slotsFor`, clamping.
2. `layout.ts` consumes it: `computeLayout` and `terminalSlot` take the splits.
3. Reducer: `splits`, `terminalSize`, `RESIZE_SEAM`, `RESIZE_TERMINAL`.
4. `Components/Seams/Seams.tsx`: the handles, pointer and keyboard.
5. `Window`: an optional corner grip, used by the terminal only.
6. Desktop wiring, then the frontend suite plus lint and build.
