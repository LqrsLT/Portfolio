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
- [ ] **2. Turn on gzip.** `nginx:1.27-alpine` ships with `#gzip on;` commented out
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
- [ ] **3. Cache headers.** None exist today. Vite fingerprints every asset filename,
      so hashed files under `/assets/` can take
      `Cache-Control: public, max-age=31536000, immutable`, while `index.html` must
      stay `no-cache` or a deploy never reaches anyone.
- [ ] **4. Contrast on the quiet text.** `text-stroke/50` is `#e8e8ea` at half
      opacity over `#0b0b10`, which lands near 4.3:1. AA wants 4.5:1 for normal text,
      so the hint lines and the "no second window yet" type of text are the likely
      complaints. `stroke/70` fixes it without changing the look much.
- [ ] **5. Meta description**, the one seo checklist item the page fails.
      `index.html` has a title, a lang and the icons, no description. Add og tags at
      the same time for when the link gets shared, even though Lighthouse does not
      score those.
- [ ] **6. Pin the nginx base image.** `frontend/Dockerfile` uses `nginx:alpine`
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
