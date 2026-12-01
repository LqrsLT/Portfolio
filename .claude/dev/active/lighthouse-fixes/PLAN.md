# lighthouse-fixes

## Why

First Lighthouse on the live site, 2026-11-30, phone profile, three runs against
https://larstokkie.com:

| Category | Runs | Target |
|---|---|---|
| Accessibility | 100, 100, 100 | 90+ |
| SEO | 91, 91, 91 | 90+ |
| Performance | 83, 88, 83 | 90+ |
| Best practices | 82, 82, 82 | 90+ |

LCP 1.6-1.8 s and TBT 60-80 ms are fine. Three things cost the points. This is the
baseline step of `closed/lighthouse-pass/`, which never ran before the deploy.

## What is wrong

1. **Layout shift, CLS 0.24-0.33 (good is under 0.1).** Lighthouse blames the projects
   window in the phone stack (`div.scroll-mt-4`, the second stack item), which moves
   down after first paint. Likeliest cause: the About window above it shows a
   three-bar `WindowSkeleton` (about 60 px), then the intro arrives at about six lines
   on a 390 px screen (about 135 px) and pushes everything below it down. The window
   entrance animation is `clip-path` and opacity, so it is not the cause. The other
   windows load the same way and may add shifts of their own below the fold.
2. **No robots.txt, SEO.** `/robots.txt` falls through to the SPA and returns
   `index.html`, which Lighthouse reads as 29 invalid lines.
3. **Deprecated APIs, best practices.** Both warnings (`StorageType.persistent`,
   `Fledge`) come from Cloudflare's own `/cdn-cgi/challenge-platform/` script, not from
   this site. Only fixable in the Cloudflare dashboard.

Also noticed: the About intro still says the lamp is one "I am building from the
driver board up". The lamp is finished. Content, not a Lighthouse item.

## Steps

- [x] **1. Confirm the shift source** before changing anything: load the live page at
      390 px in headless chromium with a `PerformanceObserver` on `layout-shift`,
      and list each shift with its sources and value. Answers whether About is the
      whole story or the other windows add to it.
- [x] **2. Fix the shift** on a branch `fix/layout-shift`. Make each window's loading
      state as tall as its loaded content on a phone, starting with About: more
      skeleton lines, or a min height on the text slot. Prefer reserving the space
      over hiding content until it loads. Add a test that the About skeleton keeps
      its reserved height. Re-measure CLS locally with the same observer.
- [x] **3. `frontend/public/robots.txt`.** Moved to `active/findability/`, which
      needs it to carry a `Sitemap:` line as well. Built there, on `fix/findability`.
- [x] **4. Lars: Cloudflare.** Decide whether to turn off JavaScript Detections or Bot
      Fight Mode (Security in the dashboard). Off: best practices goes to about 100.
      On: it stays at 82, and that is accepted, not a bug.
- [x] **5. Lars: the About intro.** New wording for the lamp line, then it goes into
      `db/init.sql` and the live row in one go.
- [x] **6. PR into `development`, then a release PR into `main`, then pull and
      rebuild on the Pi** (`deploy/README.md`).
- [x] **7. Re-measure**, three runs, median against the baseline above, recorded here.
      Then close this and `lighthouse-pass/` steps 1 and 7.

## Step 7, measured 2026-12-01

Released in PR #12 and rebuilt on the Pi on 2026-11-30 at 22:09. Lighthouse 13.6 on
the Pi itself (`~/lighthouse/run.sh`, phone profile), three runs:

| Category | Runs | Median | Baseline median |
|---|---|---|---|
| Performance | 93, 93, 95 | 93 | 83 |
| Accessibility | 100, 100, 100 | 100 | 100 |
| Best practices | 81, 81, 81 | 81 | 82 |
| SEO | 100, 100, 100 | 100 | 91 |

CLS 0.000 on all three, LCP 1.8-1.9 s. Done when is met.

- Best practices only loses the deprecations audit, now three warnings (Fenced Frame
  joined the two above), all from Cloudflare's challenge script. Accepted, as decided.
- TBT went up, 240-320 ms against 60-80. The longest task, 257-312 ms, is that same
  Cloudflare script. The baseline does not say which machine it ran on, so part of the
  jump may be the Pi's CPU under the 4x slowdown. Still scores 93.

The run did not start on its own. The rebuild printed a compose name conflict on
`website-backend` and exited 1, so `run.sh` stopped and wrote `FAILED-rebuild.txt`.
The containers came up on the new images anyway (started 22:09, image ids match the
fresh build). Ran by hand on 2026-12-01, reports in `~/lighthouse/2026-12-01_0915/`
on the Pi.

## Step 2, done 2026-11-30, PR #10

`WindowSkeleton` bars sit in boxes one body text line tall, a new `ListSkeleton`
draws rows with the same box as a project row, About reserves six lines and Projects
six rows. Local stack, same observer:

| Width | Before | After |
|---|---|---|
| 390 | 0.342 | 0.012 |
| 412, Lighthouse's phone | | 0.0002 |
| 360 / 430 | | 0.018 / 0.032 |

The rest is the intro rewrapping by one line when the web font swaps in. Under 0.1
at every width, so left alone. If it ever matters: preload the two Inter weights or
give the fallback font matching metrics.

## Decisions, 2026-11-30

- **Cloudflare stays on.** Best practices at 82 is accepted, not a bug: both
  deprecation warnings are Cloudflare's challenge script, and bot protection is worth
  more than the eight points.
- **The lamp line** becomes "a colour-mixing lamp I built from the driver board up",
  in `db/init.sql` on `fix/layout-shift`. The live row needs the same edit on the Pi
  (an `UPDATE about SET intro = ...`, or through the admin once it edits the intro).

## Step 1, measured 2026-11-30

Headless chromium, 390 x 844 phone emulation, cache off, a `layout-shift` observer,
two runs against the live site. Same result both times:

| When | Value | What moved |
|---|---|---|
| ~300-500 ms | 0.3295 | Projects 143 -> 327 px tall and pushed down 76 px; Skills and CV pushed down |
| +25 ms | 0.0123 | Projects nudged again by 23 px |

So About is not the whole story. About grows by 76 px (three bars to six lines of
intro), and Projects grows by 184 px on its own (four 12 px bars to six 38 px rows).
Both need their loading state sized like the real thing. Skills and CV are below the
fold on a phone, so their growth only counts once they are scrolled to, and a shift
during a scroll is not counted.

## Done when

Performance and SEO at 90+ over a median of three runs, CLS under 0.1, and
best practices either 90+ or explicitly accepted at 82 because of Cloudflare.
