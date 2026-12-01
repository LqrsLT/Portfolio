# lighthouse-pass — measure the deployed site and take the cheap points

## Why

`DESIGN.md` targets 90+ on all Lighthouse categories, measured from the Pi. It has
never been run. Reading the config rather than measuring already turns up several
near-certain complaints, and most of them are a few lines of nginx.

Depends on `active/release/` reaching the deploy step: a dev-server score means
nothing, because dev builds are unminified and unbundled.

## Approach

Measure first, then fix, then measure again. Performance is noisy, so take the
median of three runs before believing a number.

```bash
npx lighthouse http://<pi-address>:3000 --view
npx lighthouse http://<pi-address>:3000 --only-categories=performance --view
```

Accessibility, best practices and seo are pass/fail checklists, which makes them the
cheap points. Performance is mostly total blocking time, largest contentful paint and
cumulative layout shift.

## Steps

- [ ] **1. Baseline.** Three runs against the Pi over the real network, median
      recorded in this folder.
- [x] **2. Turn on gzip.** `nginx:1.27-alpine` ships with `#gzip on;` commented out
      and `frontend/nginx.conf` never turns it on, so the Pi serves the 206 kB bundle
      uncompressed when it could send 67 kB. Single biggest and cheapest win.

      ```nginx
      gzip on;
      gzip_vary on;
      gzip_min_length 1024;
      gzip_types text/plain text/css application/javascript application/json image/svg+xml;
      ```

      `gzip on` alone only covers html. The `gzip_types` line is the part that
      matters. Fonts are woff2 and already compressed, so leave them out.
- [x] **3. Cache headers.** None exist today. Vite fingerprints every asset filename,
      so hashed files under `/assets/` can take
      `Cache-Control: public, max-age=31536000, immutable`, while `index.html` must
      stay `no-cache` or a deploy never reaches anyone.
- [x] **4. Contrast on the quiet text.** `text-stroke/50` is `#e8e8ea` at half
      opacity over `#0b0b10`. This was written up as an AA failure near 4.3:1. It
      is not: composited and measured it is 4.56:1, which clears the 4.5:1 AA bar
      for normal text. `stroke/70` went in anyway, at 8.06:1, because the hint
      lines read better for it. A readability change, not an accessibility fix.
- [x] **5. Meta description**, the one seo checklist item the page fails.
      `index.html` has a title, a lang and the icons, no description. Add og tags at
      the same time for when the link gets shared, even though Lighthouse does not
      score those.
- [x] **6. Pin the nginx base image.** `frontend/Dockerfile` uses `nginx:alpine`
      rather than a pinned major, which the security rules ask for. Compose pulled
      `1.27-alpine` in practice.
- [ ] **7. Re-measure** and record the delta next to the baseline.

## Decisions

- **Measure from the Pi, not a laptop.** Throttled network and the real ARM CPU are
  the conditions the site actually runs under.

## Open questions

- **LCP may be gated by the api, not the bundle.** Every window fetches after the app
  mounts, so the largest paint on a cold Pi waits on Postgres plus Crow. If the
  performance number is bad, look there before looking at the javascript.

## What was done before the deploy, 2026-08-01

Everything that does not need the Pi is done. Steps 1 and 7, the baseline and the
re-measure, still wait on `active/release/` reaching the deploy.

- **gzip is on**, with the `gzip_types` list, and it was checked against the real
  image rather than read off the config: the bundle goes out as 78,919 bytes instead
  of 207,547. Fonts stay out of the list because woff2 is already compressed.
- **Cache headers** in two new locations. `/assets/` is
  `public, max-age=31536000, immutable`, which is safe because vite fingerprints every
  filename there. `= /index.html` is `no-cache`, so a deploy is never stranded behind
  a cached entry point. The SPA fallback rewrites to `/index.html` internally and
  picks up that block, so the fallback route is covered too.
- Both new blocks repeat the three security headers, because `add_header` in a
  location drops whatever the server block set. That was already the reason for the
  note at the top of the file.
- **Contrast.** All ten `text-stroke/50` uses are `text-stroke/70` now. Half opacity
  composites to `#7a7a7d` and measures 4.56:1 against `#0b0b10`, so it already passed
  AA and there was no failure to fix; 70 percent is 8.06:1. Keep the change for
  readability, not for compliance. This is a visible change to every quiet line on
  the site, so look at it in the browser pass.
- The one colour on the site under 4.5:1 is `text-accent/60` at 4.42:1, and it is
  only used on the icon-only hint dismiss button, where the 3:1 bar for non-text
  applies. Nothing to do, noted so the next pass does not rediscover it.
- **Meta description plus og:title, og:description and og:type**, and a twitter card
  type. No image tag: there is no share image, and pointing at one that does not
  exist is worse than leaving it out. Revisit if `proposed/site-assets/` produces one.
- **`nginx:1.27-alpine`** pinned in `frontend/Dockerfile`, which is what compose was
  pulling anyway.
- Verified: `nginx -t` passes, and the built image serves the headers above. Frontend
  `npm run build` and `npm run lint` green, 332 tests pass.

## Steps 1 and 7, done 2026-12-01

Both ran under `closed/lighthouse-fixes/`, which has the tables. Baseline on
2026-11-30, re-measured on the Pi after the release: performance 83 to 93, SEO 91 to
100, accessibility 100, best practices 82 to 81 (Cloudflare's own script, accepted).

The LCP question is answered: 1.8-1.9 s, scoring 0.98. The api is not holding it up.
