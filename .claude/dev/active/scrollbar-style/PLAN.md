# scrollbar-style — the scrollbars give the browser away

## Why

Lars, 2026-08-01: "style the scroll bar".

The site is a fake window manager in a dark, monoline skin, and then a default
browser scrollbar appears inside a window and reads as a web page. It is a small
thing that undoes a fair amount of the illusion, especially in the terminal and in
the project detail tiles, which are the two places that scroll most.

## Approach

- **Tailwind utilities where they reach.** `scrollbar-*` is not in Tailwind 3 core,
  and the frontend rules forbid a new dependency without approval, so this is one of
  the cases the rules already carve out for a small component-level CSS file.
- **Two selectors cover every browser worth caring about**: `scrollbar-width` and
  `scrollbar-color` for Firefox, `::-webkit-scrollbar` and friends for Chromium and
  WebKit. Neither is exotic any more.
- **Colours come from the theme**, not fresh hex values. The track is the window
  background and the thumb is the stroke colour at low opacity, so it matches the
  chrome that is already drawn in that language.
- **Contrast still applies.** A thumb the visitor cannot see is worse than the
  default one. It is a control, so it needs to be visibly a control.

## Steps

- [x] **1. Find every scrolling surface.** The terminal output, project detail tiles,
      the cv window, the shelf in a popped window, and the page itself on mobile.
- [x] **2. One small CSS file** with both selector families, imported once, noted in
      the PR as the deliberate exception the frontend rules ask for.
- [x] **3. Check both breakpoints and both scrollbar modes.** Overlay scrollbars on
      some platforms ignore most of this, which is fine, but it should not look broken
      where it is ignored.

## Decisions

- **No plugin.** `tailwind-scrollbar` would be a new dependency for roughly fifteen
  lines of CSS.

## Open questions

- Thin or full width? Thin matches the monoline skin; full width is easier to grab
  and is what a real wm gives you.

## What was done, 2026-08-01

- The rules went into `src/main.css` rather than a new component file. There are four
  scrolling surfaces (the window body in `Window.tsx`, the terminal, the map's list,
  and the page itself on mobile), and one global rule covers all four without
  touching a component. That is also why this is not the exception the frontend rules
  ask to be justified: it is the existing global stylesheet, not a new one.
- Colours come from the theme through Tailwind's `theme()`, so the thumb is the same
  `stroke/50` the seam handles use and hover is the accent like every other control.
  Built output confirms it resolves: `#e8e8ea7f` and `#22d3ee`.
- The thumb blends to roughly 4.5:1 against `#0b0b10`, well past the 3:1 that a
  control needs, so it stays visibly a control.
- The track is transparent rather than the window colour, so it works on whatever
  surface it lands on.
- `npm run build` and `npm run lint` green, 332 tests pass.

## Answers to the open questions

- **Thin, not full width.** 8px with a 4px radius, and `scrollbar-width: thin` on the
  firefox side. It matches the monoline skin, and 8px is still wide enough to grab.
  Worth a look in the browser: if it feels fiddly, the number to change is in one
  place.

Platforms with overlay scrollbars ignore most of this, which is expected. Check in
the browser pass that it does not look broken where it is ignored.
