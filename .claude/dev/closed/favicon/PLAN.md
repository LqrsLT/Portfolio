# favicon

## Why

Lars, 2026-12-01: the live site has no favicon. Google's result for larstokkie.com
shows the generic globe.

The files are there. `/favicon.ico`, `/favicon.svg`, `/favicon-16.png`,
`/favicon-32.png` and `/apple-touch-icon.png` all answer 200 with the right type, and
the live `favicon.ico` is byte for byte the repo's. The problem is what is in them:

- **Every raster is a white mark on transparent.** The ICO (16, 32, 48), both PNGs
  and the apple-touch-icon. On a light tab bar they are invisible.
- **The SVG adapts** (`#0b0b10` stroke, `#e8e8ea` under `prefers-color-scheme: dark`),
  but Chrome is known to prefer a sized PNG or ICO over an SVG with no size, so
  Chrome likely shows the white one.
- **Google draws the favicon on a white circle**, so once it fetches one of the white
  rasters the result shows an empty circle. Today it shows the globe because it has not
  fetched one yet. The site has only been live since 2026-11-30, and `robots.txt`
  allows everything, so that part is just Google not having crawled it.
- **The mark is thin at 16 px.** Stroke 10 on a 212 unit viewBox is 0.75 px, and the
  Logo repo's `brand.md` already says the centre muds into a blob at 16 px.

A plain black mark has the same bug mirrored: it vanishes on a dark tab bar. Rendered
side by side on `#f1f3f4` and `#35363a`, only a filled tile reads on both.

## Approach

- **A dark tile everywhere.** `#0b0b10` rounded square, `#e8e8ea` mark, the site's own
  `bg` and `stroke` tokens. Same look in the SVG, the ICO and the apple-touch-icon, so
  it no longer matters which file a browser or Google picks.
- **Geometry from the Logo repo** (`LqrsLT/Logo`), not hand-edited. The site's mark is
  its arc lineage: `src/logo-oneline-arc.py` with ring 100, gap 28, bow 22.
  That reproduces `MARK` in `Components/Logo/Logo.tsx` and the path in today's
  `favicon.svg`. The generator is interactive and takes its defaults (ring 103,
  stroke 6, white) when there is no tty, so answer the prompts or import `build()`.
  Its PNG renders are previews and stay out of the Logo repo.
- **Heavier stroke at small sizes**, tuned by eye on a 16, 32, 48 ladder. Only the
  stroke and the inset change. A simplified small-size mark is a brand decision that
  belongs to the Logo repo (`proposed/small-size-audit/`), not this plan.
- **Fewer files.** One ICO carries 16, 32 and 48 (48 is the multiple Google asks for),
  so `favicon-16.png` and `favicon-32.png` go. The head becomes the usual three:

  ```html
  <link rel="icon" href="/favicon.ico" sizes="48x48" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  ```

- **apple-touch-icon is full bleed**, a 180 px `#0b0b10` square with no rounding. iOS
  rounds the corners itself.
- **Built with what is on the machine**: `rsvg-convert` and `magick`, the same tools
  the Logo repo uses. No new dependency. The commands go in this plan, not in a script.
- **Same file names.** Browsers and Google ask for `/favicon.ico` by convention, so no
  renaming to bust caches. Cloudflare caches the icons at the edge for 4 hours
  (`cache-control: max-age=14400`, `cf-cache-status: HIT`), so the deploy needs a purge.

## Steps

- [x] **0. Diagnose**, 2026-12-01. Above.
- [x] **1. Branch** `fix/favicon` off `development`.
- [x] **2. The mark.** Clone `LqrsLT/Logo` outside this repo, generate with ring 100,
      gap 28, bow 22, colour `#e8e8ea`, and check the path matches `Logo.tsx`.
- [x] **3. `favicon.svg`.** Tile with rounded corners, the mark inset, the tuned
      stroke. Drops the `prefers-color-scheme` style, the tile needs no flip.
- [x] **4. Rasters.** Render 16, 32 and 48 from the SVG (16 may get its own heavier
      stroke) and pack them into `favicon.ico`. Render the full-bleed 180 px
      `apple-touch-icon.png`. Delete `favicon-16.png` and `favicon-32.png`.
- [x] **5. `index.html` head** down to the three links above.
- [x] **6. Check.** A ladder of 16, 32, 48 on a light (`#f1f3f4`) and a dark
      (`#35363a`) tab bar, and the 32 px frame on a white circle the way Google shows
      it. Lars looks at the previews in the PR, it had to ship today. `npm run build` and
      `npm run lint` green, and `dist/` holds the new files and not the old PNGs.
- [ ] **7. PR into `development`**, then a release PR into `main`, then rebuild on the
      Pi (`deploy/README.md`). After the rebuild, check `docker ps` rather than the
      exit code: the last rebuild printed a compose name conflict and exited 1 while
      the containers came up fine.
- [ ] **8. Lars: Cloudflare purge** of `/favicon.ico`, `/favicon.svg` and
      `/apple-touch-icon.png` (Caching, Purge by URL), or wait 4 hours. Then `curl`
      each one and compare checksums with the repo, and look at a real tab in light
      and dark mode.
- [ ] **9. Lars: Google.** Search Console, inspect `https://larstokkie.com/` and
      request indexing. Google fetches favicons on its own schedule, days to weeks,
      so the globe can linger after the fix is live. Record here when it changes.

## Built, 2026-12-01, on `fix/favicon`

- **One SVG drives every frame.** Stroke 18 on a 240 unit tile, corner radius 52. A
  ladder of 14 to 32 showed heavier strokes fill the counters in at 16 px and blob
  the petals at 32, so the 16 px frame gets no stroke of its own. It still muds a
  little at 16, as `brand.md` said it would, but reads as a ring with an X.
- **apple-touch-icon** is a 280 unit square with no rounding and stroke 12, so the
  mark has room once iOS rounds the corners.
- **Tests.** 11 tests in `Desktop.test.tsx` failed on `development` too, only under
  Node 25: it ships its own `localStorage`, an empty one without
  `--localstorage-file`, and it wins over jsdom's. `vitest.config.ts` now starts the
  workers with `--no-experimental-webstorage`. Checked that Node 22, which CI runs,
  accepts the flag. 244 pass.
- Previews in this folder: `preview-icon.png` (the files) and `preview-browser.png`
  (a tab strip and a Google result, light and dark, before and after, drawn by
  headless Chromium with the real files).

Commands, from `frontend/public/`:

```bash
# the mark: build(100, 28, 22, ...) in LqrsLT/Logo src/logo-oneline-arc.py. Its module
# exits without rich, so install it in the Logo repo's venv or stub it for build().
# favicon.svg: viewBox "153 200.5 240 240", rect rx 52 #0b0b10, path #e8e8ea width 18
for sz in 16 32 48; do rsvg-convert -w $sz -h $sz favicon.svg -o /tmp/f$sz.png; done
magick /tmp/f16.png /tmp/f32.png /tmp/f48.png favicon.ico
# apple.svg: viewBox "133 180.5 280 280", no rx, stroke 12
rsvg-convert -w 180 -h 180 apple.svg -o /tmp/apple.png
magick /tmp/apple.png -background '#0b0b10' -flatten -strip -define png:color-type=2 apple-touch-icon.png
```

## Decisions

- **2026-12-01, dark tile everywhere** (Lars). Not a plain black mark, which fails on
  dark tab bars, and not an adaptive bare mark in tabs with tile rasters elsewhere,
  which is two looks to keep in step.
- **Stroke tuning only**, no simplified mark. That is the Logo repo's call.

## Open questions

- If the centre still muds at 16 px after the stroke tune: accept it (a high density
  tab draws the 32 px frame anyway), or pick up `small-size-audit` in the Logo repo?
- The Logo repo's `assets.md` still says no favicon and no light-background variant
  exists. Note this tile there once it ships?
