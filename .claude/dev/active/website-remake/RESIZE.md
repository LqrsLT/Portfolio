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

## Tasks

1. `frontend/src/wm/seams.ts` + test: templates as seam functions, `seamsFor`,
   `slotsFor`, clamping.
2. `layout.ts` consumes it: `computeLayout` and `terminalSlot` take the splits.
3. Reducer: `splits`, `terminalSize`, `RESIZE_SEAM`, `RESIZE_TERMINAL`.
4. `Components/Seams/Seams.tsx`: the handles, pointer and keyboard.
5. `Window`: an optional corner grip, used by the terminal only.
6. Desktop wiring, then the frontend suite plus lint and build.
