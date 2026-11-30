# release — get the remake onto the Pi

## Why

All four build phases are done and merged into `development`. The last unchecked box
in the remake plan is the release itself. This folder carries the sequence and the
checks so the release is not improvised.

The remake folder moved to `.claude/dev/closed/website-remake/` on 2026-08-01. Its
durable content was promoted to `.claude/docs/design.md` and
`.claude/docs/frontend-architecture.md`.

## State of the tree, checked 2026-11-22

- Every PR up to #16 is merged. The six backlog PRs this plan was waiting on (#4 to
  #9) merged long ago, and their plans are in `dev/closed/`.
- Chat and ssh were taken off `development` on 2026-11-22 and parked on side
  branches (`closed/park-chat-and-ssh/`). They are not part of this release.
- `development` is 231 commits ahead of `origin/main` and 3 behind. Local `main` is
  6 ahead and 3 behind `origin/main`. Step 4 still applies.
- A code review on 2026-11-22 found the code itself in good shape and raised two
  things to fix before the release: `active/release-hardening/` (the login limit behind
  the tunnel, the Pi compose, small image fixes) and `active/content-pass/` (private
  repo links, skills with no projects, references, the cv PDF). Two small backend
  cleanups went to `proposed/backend-tidy/` and wait until after.

## Approach

Order matters: fix what a visitor would hit, look at the thing in a browser before
asking anyone to review it, and reconcile `main` before opening a PR into it.

## Steps

- [x] **1. Decide what ships in `feat/window-toss`.** Settled by merging PR #3.
- [x] **2. Browser pass**, after release-hardening and content-pass land. See the
      checklist below. Done 2026-11-30, findings at the bottom.
- [x] **3. `feat/window-toss` merged as PR #3.**
- [x] **4. Reconcile local `main` with `origin/main`** (ahead 6, behind 3). Done
      2026-11-30: the 6 local commits were already in `development`, and the 3
      old-site commits on `origin/main` were merged into `development` with
      `-s ours` (`fix/reconcile-main`), keeping the remake's files.
- [x] **4b. Old nginx hardening back in** (`fix/nginx-hardening`), required before
      the deploy. The `-s ours` merge dropped the old site's `server_tokens off`,
      dotfile 404s, `Permissions-Policy`, `client_max_body_size 1m` and the general
      rate limits (30r/s site, 10r/s api). Left out on purpose: the old CSP and the
      `/admin` path block, which would break the remake. Merged as PR #3.
- [x] **5. Release PR `development` -> `main`.** Merged as PR #7 on 2026-11-30, a
      merge commit. Tests and Build green on `main`.
- [x] **6. Deploy to the Pi** through the compose file from `release-hardening/`. The
      Pi's database volume belongs to the old site, and `init.sql` only runs on a
      fresh volume, so the remake starts on a new volume. Set `ADMIN_USER`,
      `ADMIN_PASSWORD` and `DB_PASS` in the Pi's `.env` first.
      - Set `ADMIN_TOTP_SECRET` in the Pi's `.env` too (`head -c 20 /dev/urandom |
        base32`, then scan it with `qrencode`, see `deploy/README.md`). Without it
        admin login is off and the backend logs why.
      - Check the Pi keeps time with NTP (`timedatectl` says the clock is
        synchronized). Codes are checked against the db's clock with one step of
        slack either side, so a clock more than about 30 seconds off refuses them.
      - Done 2026-11-30. The Pi's checkout was still the pre-rewrite history, so it got
        a fresh clone at `~/Projects/Zelf/Portfolio` with `.env` and the tunnel
        override carried over. The stack runs as compose project `website` on
        `website_pgdata`. Cloudflare already targeted `website-frontend:3305`, so the
        old site (nginx on 3000) had been unreachable until the swap. Checked from
        outside: pages, api and cv 200, `/.env` 404, headers present, admin 401
        without a session. The old `portfolio_pgdata` volume and checkout were
        removed afterwards on Lars's word.
- [x] **7. Housekeeping before closing:** ~~`git mv` `admin-console/` (merged as #12)
      and `project-refresh/` (all steps done) into `dev/closed/`~~ done 2026-11-29.
      ~~Remove the `known-issues.md` entry about `main.cpp` including `queries.cpp`~~
      done 2026-11-30, with the stale legacy-code entry. ~~Close `repo-migration/` and
      `park-world-map/`~~ done 2026-11-30. Closed 2026-11-30 after the deploy. What lasts
      is already in `deploy/README.md`. Lighthouse after the deploy is tracked in
      `closed/lighthouse-pass/`.

## Blocked on Lars, not on code (all settled by 2026-11-30)

The questions from the 2026-11-22 review sit in the open questions of the plan they
belong to, to be answered when that plan starts:

- `content-pass/`: which repos go public, whether to reverse the two
  `project-refresh` decisions, and how the home IP comes out of the Portfolio repo.
- `release-hardening/`: where the production compose lives, and who reads the Pi.

Also on Lars: the READMEs and photos for the public repos, and
`frontend/public/cv.pdf`. The cv button stays hidden until the PDF lands, so it does
not hold up the deploy.

## The browser pass

Before this, no one had looked at phases 3 and 4, the grid rework, resize, the window
toss or the handles in a browser. All of them have tests and review behind them.

- **on a phone first**, as a recruiter would: can someone get from the link to a
  project's details within ten seconds without knowing what a tiling wm is
- the terminal: `find`, `projects --lang`, `host`, the unix aliases
- dragging seams and the floating corner grip
- both breakpoints, plus reduced motion

The map, the second window and the throw were parked on 2026-11-30
(`chore/park-world-map`), so the pop-out, sync, spatial lines, throw, shelf and Wayland
tier checks are gone from this list.

Done 2026-11-30. The handle brightness (`stroke/50` seams, `stroke/60` grip) was the
one thing only Lars's machine could settle, and Lars kept it as it is.

Record what the browser said the way `closed/website-remake/MAP.md` section 14 does.
That is where the last four bugs came from.

## Decisions

- **Browser pass before the PR** (from `NEXT.md`, 2026-07-31). A reviewer should not
  be the first person to load the page.
- **Lighthouse is measured after step 6**, from the Pi over the real network. The
  baseline and re-measure steps are still open in `closed/lighthouse-pass/`.
- **Hardening and content before the browser pass** (2026-11-22). The pass should look
  at what ships, not at private-repo 404s that are already known.

## Browser pass findings

- 2026-11-30, phone: a tapped project opened at the very bottom of the stack, below
  skills, cv and the terminal, although the design says under projects. The stack
  reused the desk's window order, which appends details. Fixed on
  `fix/mobile-detail-order`: the phone stack puts details right under projects,
  newest first, and scrolls the new one to the top of the screen.
- 2026-11-30, desktop: the hints, the `2 windows, T1` line and the pop-out buttons
  cycled about once a second. Presence dropped a peer after 750 ms of silence, and
  background tabs only tick once a second. Not fixed: Lars parked the map and the
  second window instead (`chore/park-world-map`, notes in `proposed/world-map/`).
