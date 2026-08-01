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

## State of the tree, checked 2026-08-01

- `development` is in sync with `origin/development`. The 12 unpushed doc commits
  `NEXT.md` warned about have been pushed since.
- `feat/window-toss` is 17 commits ahead of `development` and 12 behind it. Pushed,
  **no PR open**.
- Local `main` is ahead of `origin/main` by 6 and behind by 3. Unchanged since
  `NEXT.md` flagged it, and it still has to be sorted before a release PR or the
  diff reads as noise.
- No open PRs on the repo at all.

## Approach

Order matters: look at the thing in a browser before asking anyone to review it,
and reconcile `main` before opening a PR into it.

## Steps

- [ ] **1. Decide what ships in `feat/window-toss`.** Steps 8, 10 and 11 of
      `window-toss/PLAN.md` are open, and step 7 is half done. Either finish them or
      write them down as deferred. Do not let the PR imply the plan is complete.
- [ ] **2. Browser pass.** See the checklist below. This is the highest-value hour
      of the whole release and it comes before the PR, not after.
- [ ] **3. Lars pushes `feat/window-toss`, Claude opens the PR into `development`.**
      The branch carries the throw gesture, the shelf, the grid rework, resize and
      the visible handles.
- [ ] **4. Reconcile local `main` with `origin/main`** (ahead 6, behind 3).
- [ ] **5. Release PR `development` -> `main`.**
- [ ] **6. Deploy to the Pi** with the compose stack.
- [ ] **7. `git mv` `window-toss/` into `dev/closed/`**, and this folder with it.
      Promote anything with lasting value into `.claude/docs/` first.
      `website-remake/` is already closed. Note that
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

Tracked in `proposed/site-assets/`: `frontend/public/cv.pdf` does not exist, and
`image_path` is empty for every project. Neither blocks the deploy, but both are
visible gaps on a released site.

## Decisions

- **Browser pass before the PR** (from `NEXT.md`, 2026-07-31). A reviewer should not
  be the first person to load the page.
- **Lighthouse is not in this plan.** It wants to be measured from the Pi over the
  real network, so it can only happen after step 6. See
  `proposed/lighthouse-pass/`.

## Open questions

- Does `feat/window-toss` go in as one PR, or does the unfinished half get stripped
  out first? Step 1 settles it.
