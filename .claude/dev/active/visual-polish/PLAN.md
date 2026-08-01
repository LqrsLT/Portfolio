# visual-polish — three taste items carried out of the old thoughts list

## Why

These three sat in `.claude/dev/proposed/thoughts.md` until it was rewritten on
2026-08-01, and the remake's `NEXT.md` listed them as "ideas not scheduled" before it
was deleted the same day. They are kept here so clearing those two files does not
silently drop them. None is a bug; all three are taste, and any of them can be
dropped on purpose rather than by accident.

## The three

- **An open and close animation for a project when one is already open.** Opening a
  second project detail while one is already up currently just re-tiles. The grid
  animates between arrangements, but the project itself does not have an entrance of
  its own, so two projects opening reads the same as one moving.
- **A better logo and draw-in animation.** The chrome is drawn in the logo's
  thin-stroke language and the border draw-in already exists, but the logo itself has
  not had the same attention. There is an earlier draw animation in one of the old
  portfolios worth looking at before starting from nothing.
- **A different accent colour.** Long-standing itch, never acted on.

## Approach

- **The accent colour is one token.** It lives in `tailwind.config.js` under
  `theme.extend`, which is where the design tokens are supposed to live, so trying a
  different one is a one-line experiment rather than a refactor. Whatever replaces it
  has to clear WCAG AA against the near-black background, which rules out most of the
  saturated neons that look right in a screenshot.
- **The project animation is gated on reduced motion**, like every other non-essential
  animation on the site.
- **The logo is its own project.** `LarsLT/Logo` is a Python generator that already
  emits the mark as a single-stroke SVG specifically so it can animate as one
  continuous line. Any logo work happens there and lands here as an asset.

## Steps

- [ ] **1. Try three accent colours** against the real page, not against a palette,
      and check contrast on each.
- [ ] **2. Decide whether the project open animation is worth it** at all, now that
      the grid animates between arrangements. It may already be enough.
- [ ] **3. Logo pass in the `Logo` repo**, then bring the asset over.

## Decisions

- **Kept rather than dropped.** They were removed from `thoughts.md` in the same edit
  that added five new items, which reads more like a rewrite than a decision to bin
  them.

## Open questions

- Is the accent actually wrong, or just unfamiliar after staring at it for two weeks?
  Worth answering before spending an evening on it.
