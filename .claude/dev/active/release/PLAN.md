# release — get the remake onto the Pi

## Why

All four build phases are done and merged into `development`. The last unchecked box
in the remake plan is the release itself, and nothing in the remake has ever been
opened in a browser. This folder carries the sequence and the checks so the release
is not improvised.

The remake folder moved to `.claude/dev/closed/website-remake/` on 2026-08-01, once
the release was split out into here. Its durable content was promoted to
`.claude/docs/design.md` and `.claude/docs/frontend-architecture.md`. This folder
also replaces the throwaway `NEXT.md` that used to sit alongside it.

## State of the tree, checked again 2026-08-01, later

The section this replaces was written before PR #3 merged and was out of date within
the hour. What is actually true:

- `feat/window-toss` **merged into `development` as PR #3** at 09:10. Steps 1 and 3
  below are done, and `.github/workflows/close-merged-plan.yml` already moved
  `window-toss/` into `dev/closed/`, which is most of step 7.
- `development` is 141 commits ahead of `origin/main` and 3 behind it. Local `main`
  is still ahead 6 and behind 3, unchanged, and still has to be sorted before a
  release PR or the diff reads as noise. That is step 4 and it is the real next move.
- Six PRs are open into `development` from the backlog: #4 open-detail-timing,
  #5 seam-cascade, #6 scrollbar-style, #7 lighthouse-pass, #8 dependency-housekeeping,
  #9 site-assets. Four of those change what the browser pass would be looking at, so
  the pass wants to happen after they merge, not before.

## Approach

Order matters: look at the thing in a browser before asking anyone to review it,
and reconcile `main` before opening a PR into it.

## Steps

- [x] **1. Decide what ships in `feat/window-toss`.** Settled by merging PR #3.
- [ ] **2. Browser pass**, after the six open PRs merge. See the checklist below,
      plus the four things those PRs changed: the timing of a project opening, a seam
      dragged past its neighbour's minimum, the scrollbars, and every quiet line of
      text now that it is brighter. Still the highest-value hour of the release.
- [x] **3. `feat/window-toss` merged as PR #3.**
- [ ] **4. Reconcile local `main` with `origin/main`** (ahead 6, behind 3).
- [ ] **5. Release PR `development` -> `main`.**
- [ ] **6. Deploy to the Pi** with the compose stack.
- [ ] **7. `git mv` `window-toss/` into `dev/closed/`**, and this folder with it.
      Promote anything with lasting value into `.claude/docs/` first.
      `window-toss/` is already closed, and so are the six plans behind the open PRs
      once those merge. Note that
      `.github/workflows/close-merged-plan.yml` does this automatically when a
      `feat/<slug>` PR merges and the slug matches the folder name, which it does for
      `window-toss` and did not for the remake's phase branches.

## The browser pass

Nothing here has been seen by a human. Phases 3 and 4, the grid rework, resize, the
window toss and the handles all have tests and review behind them and no eyes.

- the terminal: `find`, `projects --lang`, `host`, the unix aliases
- pop-out and the second window: presence, the map's sync, spatial lines
- throwing a project both ways, and the shelf collecting several
- dragging seams and the floating corner grip
- both breakpoints, plus reduced motion

Two things only Lars's own machine can settle:

- **The Wayland coordinate tier.** T0/T1 detection is the caveat the design spec
  raised on 2026-07-21. Native-Wayland browsers report bogus `screenX/Y`, so aiming
  falls back to the named-window strip. Only Hyprland can confirm which path it takes.
- **Whether the handle brightness is right.** `stroke/50` and `stroke/60` are a taste
  call, and a one-word change either way. See `closed/website-remake/RESIZE.md`.

Record what the browser said the way `closed/website-remake/MAP.md` section 14 does.
That is where the last four bugs came from.

## Blocked on Lars, not on code

Tracked in `site-assets/`. The cv download no longer 404s: PR #9 hides the offer
until the file exists, so the deploy is not held up by it. Landing the real cv is two
lines, `frontend/public/cv.pdf` plus flipping `CV_PDF_AVAILABLE`. Project imagery is
untouched and still needs a yes or no.

## Decisions

- **Browser pass before the PR** (from `NEXT.md`, 2026-07-31). A reviewer should not
  be the first person to load the page.
- **Lighthouse is not in this plan.** It wants to be measured from the Pi over the
  real network, so it can only happen after step 6. See
  `proposed/lighthouse-pass/`.

## Open questions

- Does `feat/window-toss` go in as one PR, or does the unfinished half get stripped
  out first? Step 1 settles it.
