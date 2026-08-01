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

- [ ] **1. Find every scrolling surface.** The terminal output, project detail tiles,
      the cv window, the shelf in a popped window, and the page itself on mobile.
- [ ] **2. One small CSS file** with both selector families, imported once, noted in
      the PR as the deliberate exception the frontend rules ask for.
- [ ] **3. Check both breakpoints and both scrollbar modes.** Overlay scrollbars on
      some platforms ignore most of this, which is fine, but it should not look broken
      where it is ignored.

## Decisions

- **No plugin.** `tailwind-scrollbar` would be a new dependency for roughly fifteen
  lines of CSS.

## Open questions

- Thin or full width? Thin matches the monoline skin; full width is easier to grab
  and is what a real wm gives you.
