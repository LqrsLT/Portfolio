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
      Confirmed by grep: `src/` has exactly three `overflow-auto` containers, the
      `Window.tsx` body, the `Terminal.tsx` output pane and the `Map.tsx` list, plus
      the page itself. The detail tiles, the cv window and the popped shelf are all
      `Window` bodies, so that one container covers them.
- [x] **2. One small CSS file** with both selector families, imported once, noted in
      the PR as the deliberate exception the frontend rules ask for. The rules live in
      the existing `src/main.css`. Scrollbar parts are pseudo-elements and have no
      Tailwind utility, which is the justification the frontend rules ask for.
- [ ] **3. Check both breakpoints and both scrollbar modes.** Overlay scrollbars on
      some platforms ignore most of this, which is fine, but it should not look broken
      where it is ignored.

      Un-ticked 2026-08-01. This was ticked on the first pass but never done, and the
      notes under it admitted as much by deferring the check to "the browser pass".
      Part of it is now genuinely covered by measurement in headless chromium:

      - **Scrollbar modes: done.** Forcing overlay scrollbars
        (`--enable-features=OverlayScrollbar`) leaves the three styled containers at
        an 8px layout gutter while an unstyled control drops to 0px. Styling the
        webkit parts opts an element out of overlay mode, so on those platforms our
        scrollers take 8px of layout instead of floating over the content. Not broken,
        but it is a real difference worth seeing.
      - **Breakpoints: partly.** The scrollbar rules carry no media query and the same
        three containers exist at both breakpoints, with the mobile page scroll
        covered by the class on `<html>`. That is reasoning plus a measurement, not a
        look.

      What is still genuinely open is the part that needs eyes: whether 8px feels
      fiddly to grab, and whether the thumb reads right against the window background
      at both breakpoints. That wants a human in a real browser.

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

  **Superseded, see the correction below.** The "one global rule covers all four"
  claim was wrong, and it is the reason none of this reached the screen.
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

## Correction, 2026-08-01

The first pass styled nothing. Two independent reasons, both measured in chromium
rather than argued:

1. **The rules were on an ancestor.** They sat on `html`, and a scrollbar is styled
   by the element that actually scrolls. `scrollbar-width` does not inherit at all
   (measured: `html` computes `thin`, a nested scroller computes `auto`). The webkit
   parts were written unscoped, so those did reach every element, but see below.
2. **The two families are mutually exclusive.** Chromium 121 and later drop every
   `::-webkit-scrollbar` rule for any element whose `scrollbar-color` is not `auto`.
   `scrollbar-color` *does* inherit, so setting it on `html` pushed it onto every
   scroller on the page and killed the webkit block everywhere. Measured: a nested
   scroller under the old CSS got a 15px default scrollbar despite
   `::-webkit-scrollbar { width: 8px }` being in the sheet, and the same scroller with
   `scrollbar-color: auto` got the intended 8px.

So in chromium the containers kept a default 15px scrollbar that merely picked up the
thumb colour by inheritance, with no 8px width, no radius and no accent hover. In
firefox they got the colour but not the thin width.

The fix:

- A `.wm-scrollbar` class carries the styling, and it goes on the three real scroll
  containers plus `<html>` for the page scroll. Not an ancestor.
- The standards properties are gated behind
  `@supports not selector(::-webkit-scrollbar)`, so chromium and safari keep the
  pseudo-element styling and firefox gets `scrollbar-width` / `scrollbar-color`.
  Chromium reports `CSS.supports('selector(::-webkit-scrollbar)')` as true, so the
  gate closes there and opens in engines with no webkit rules to lose.
- Colours still come from the theme via `theme()`, unchanged.

Measured before and after against the compiled bundle, same page, same browser:

| container           | before | after |
|---------------------|--------|-------|
| terminal output     | 15px   | 8px   |
| window body         | 15px   | 8px   |
| map list            | 15px   | 8px   |
| control, no class   | 15px   | 15px  |
