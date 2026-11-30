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

- [ ] **1. Confirm the shift source** before changing anything: load the live page at
      390 px in headless chromium with a `PerformanceObserver` on `layout-shift`,
      and list each shift with its sources and value. Answers whether About is the
      whole story or the other windows add to it.
- [ ] **2. Fix the shift** on a branch `fix/layout-shift`. Make each window's loading
      state as tall as its loaded content on a phone, starting with About: more
      skeleton lines, or a min height on the text slot. Prefer reserving the space
      over hiding content until it loads. Add a test that the About skeleton keeps
      its reserved height. Re-measure CLS locally with the same observer.
- [ ] **3. `frontend/public/robots.txt`** allowing everything, on the same branch.
      Check nginx serves it as `text/plain` and not the SPA fallback.
- [ ] **4. Lars: Cloudflare.** Decide whether to turn off JavaScript Detections or Bot
      Fight Mode (Security in the dashboard). Off: best practices goes to about 100.
      On: it stays at 82, and that is accepted, not a bug.
- [ ] **5. Lars: the About intro.** New wording for the lamp line, then it goes into
      `db/init.sql` and the live row in one go.
- [ ] **6. PR into `development`, then a release PR into `main`, then pull and
      rebuild on the Pi** (`deploy/README.md`).
- [ ] **7. Re-measure**, three runs, median against the baseline above, recorded here.
      Then close this and `lighthouse-pass/` steps 1 and 7.

## Done when

Performance and SEO at 90+ over a median of three runs, CLS under 0.1, and
best practices either 90+ or explicitly accepted at 82 because of Cloudflare.
