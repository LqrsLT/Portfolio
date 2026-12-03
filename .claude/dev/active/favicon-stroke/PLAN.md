# favicon-stroke

## Why

Lars, 2026-12-03: the favicon in the Google result for larstokkie.com is ugly, the
line is too thin. Asked for double the thickness.

## Approach

- **Stroke 24, not 36.** Double (18 to 36) fills the arcs in at 16 to 48 px and the X
  disappears, the mark reads as a disc with four holes. `preview-widths.png` shows
  18, 22, 24, 27, 30 and 36 on a white circle the way Google draws it. Lars picked 24.
- **Same scale on the apple-touch-icon**: stroke 12 to 16 on its 280 unit square.
- Tile, inset, colours and file names stay. Rasters rebuilt with the commands in
  `closed/favicon/PLAN.md`.

## Steps

- [x] 1. Plan, branch `fix/favicon-stroke` off `development`.
- [x] 2. `favicon.svg` stroke 24, rebuild `favicon.ico` (16, 32, 48) and
      `apple-touch-icon.png` (stroke 16, its svg made from `favicon.svg` with viewBox
      `133 180.5 280 280` and no `rx`).
- [x] 3. `npm run build` and `npm run lint` green, `dist/` carries the new icons.
      Previews for the PR, before and after, drawn by headless Chromium with the real
      files: `preview-icon.png` (the files) and `preview-browser.png` (a tab strip and a
      Google result, light and dark, plus a close up of the Google disc).
- [ ] 4. PR into `development`, then a release PR into `main`.
- [ ] 5. Lars: rebuild on the Pi (`deploy/README.md`), purge `/favicon.ico`,
      `/favicon.svg` and `/apple-touch-icon.png` in Cloudflare. Google refetches on its
      own schedule.

## Open questions

- none.
