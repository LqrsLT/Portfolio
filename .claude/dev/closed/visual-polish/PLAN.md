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

- [x] **1. Try three accent colours** against the real page, not against a palette,
      and check contrast on each. Measured, three put forward below, nothing changed
      in the config. Lars picks.
- [x] **2. Decide whether the project open animation is worth it** at all, now that
      the grid animates between arrangements. It may already be enough. Answered
      below: the opening half already was, the closing half was not, so only the
      close was built.
- [ ] **3. Logo pass in the `Logo` repo**, then bring the asset over. Deferred, see
      below.

## Decisions

- **Kept rather than dropped.** They were removed from `thoughts.md` in the same edit
  that added five new items, which reads more like a rewrite than a decision to bin
  them.

### 2. Opening was already enough, closing was not

Stacked on `fix/open-detail-timing`, which put `wm-window-in` on every window and
gave a window opened later `--wm-stagger: 0ms` so it draws at once. With that in,
the three halves of the question land differently.

- **Opening: already good, nothing added.** A detail window is keyed by
  `detail:<slug>`, so a project opening is a new dom node and gets the 300ms wipe
  on its own. The plan's worry that "two projects opening reads the same as one
  moving" is not what the code does any more.
- **Swapping: already good, nothing added.** There is no swap to animate. Opening
  project B while A is up mounts a second window rather than editing the first, so
  it reads as an arrival, which is the honest thing for it to read as. Covered by a
  test now so it stays true.
- **Closing: was genuinely missing, so it was built.** React unmounted the window
  the instant the reducer dropped the slug, and the grid reflowed into a hole that
  had never visibly emptied. The window now runs `wm-window-out`, the entrance
  played backwards at 180ms `ease-in`, and only then does `CLOSE_DETAIL` reach the
  reducer. Leaving is deliberately quicker than arriving. Escape and the close
  button go the same way, and `prefers-reduced-motion` skips straight to the
  dispatch, so nothing is delayed for someone who asked for no motion.

Known and left alone: opening a fourth project evicts the oldest inside the
reducer, and that one still pops. Animating it would mean holding the *new* window
back by 180ms to let the old one leave, which trades a visible pop nobody is
looking at for a delay on the thing they just clicked. Not worth it.

### 1. Three accent candidates, measured

Contrast computed against the real background `#0b0b10` with the WCAG 2.1 relative
luminance formula. Two numbers per candidate: the solid colour, and the same colour
at `text-accent/80` flattened onto the background, which is the hint text in
`Hint.tsx` and the lowest-contrast real use of the token.

| hex       | solid    | at /80  | character |
|-----------|----------|---------|-----------|
| `#f5c542` | 12.11:1  | 7.93:1  | warm gold, amber CRT phosphor, the biggest change on offer because it flips the page from cold to warm |
| `#7ee787` | 12.78:1  | 8.33:1  | soft terminal green, keeps the computer reading without the cyan's sci-fi chill, and not a neon lime |
| `#b4befe` | 10.97:1  | 7.23:1  | pale periwinkle, quietest of the three, near identical luminance to the current cyan so the focus ring reads at the same weight |

All three clear AA (4.5:1) and AAA (7:1) for body text, solid and at 80%. The
current `#22d3ee` measures 10.86:1 solid and 7.16:1 at 80%, so all three are a
small step up rather than a compromise.

**The plan's premise about neons was wrong, and worth recording.** "Most of the
saturated neons look right in a screenshot but fail AA" is a light-background
instinct. Against `#0b0b10` almost nothing fails: of twenty-four colours checked,
including dracula pink, fuchsia-400 and orange-500, every single one cleared AA
solid and the worst was 7.00:1. Contrast is not the filter here. Taste is, and the
`/80` column is the only place the choice gets tight, where orange-500 drops to
4.76:1 and violet-400 to 4.93:1.

To try one, edit the single token at the top of `frontend/tailwind.config.js`:

```js
const accent = '#f5c542';
```

`boxShadow.focus` reads the same constant, so the focus halo follows on its own and
there is nothing else to change.

### 3. The logo is deferred

Not started, deliberately. The mark and its draw-in live in the `LarsLT/Logo`
repo, which emits the single-stroke SVG this site consumes; the work belongs there
and arrives here as an asset. Lars deferred it rather than dropping it, so the step
stays unticked.

## Open questions

- Is the accent actually wrong, or just unfamiliar after staring at it for two weeks?
  Worth answering before spending an evening on it. The contrast maths cannot answer
  this one, and it has been measured now, so what is left is entirely taste.
