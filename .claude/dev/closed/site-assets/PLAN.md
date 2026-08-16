# site-assets — the two content gaps a visitor can see

## Why

Both are blocked on Lars producing a file, not on code. They are tracked here so the
release does not quietly ship with a dead download button.

## The gaps

- **`frontend/public/cv.pdf` does not exist.** The cv window's download button and
  the terminal's `cv` command both link to it. This was written up as a 404. It was
  worse than that: the SPA fallback answered `/cv.pdf` with 200 and the body of
  `index.html`, so the button handed over the html shell under a pdf name. Closed by
  step 1.
- **No project imagery.** `image_path` is empty for every project and no window
  renders an image yet. The schema has carried `image_path` and `alt_image` since the
  original site.

## Steps

- [x] **1. Decide what the cv button does until the PDF exists.** Shipping a button
      that 404s is worse than not shipping the button. Either hide it when the asset
      is missing, or hold the release until the file lands. Decided: hide it. A
      single `CV_PDF_AVAILABLE` flag in `frontend/src/assets.ts` gates the cv
      window's button and the terminal's `cv` output, so the release is not held
      on a file only Lars can produce.
- [ ] **2. Lars adds `frontend/public/cv.pdf`.**
- [ ] **3. Decide whether project imagery is in scope at all.** The windows are text
      and chrome today and they read fine that way. Adding images is a design change,
      not a fill-in-the-blank.
- [ ] **4. If yes: shoot or capture the images**, size and compress them before they
      enter the repo (no multi-MB originals), populate `image_path` and `alt_image`
      in `db/init.sql`, and render them in the project windows with real alt text.

## Decisions

- **`alt_image` is not decorative.** Every project image gets meaningful alt text,
  since the accessibility rules ask for it and a screenshot of a project carries
  information.
- **One flag, read at build time, not a vite `define`.** `CV_PDF_AVAILABLE` is a
  plain exported boolean. A `define` was considered and rejected: it splits the
  truth between the config and the source, and it cannot be tested, since vitest
  would need the same define wired separately. The `: boolean` annotation on it is
  load bearing. Without it TypeScript narrows to the `false` literal and calls the
  other branch dead code.
- **When the pdf lands**, drop it in `frontend/public/`, flip the flag, and the
  button and the `cv` command come back on their own. No other edit.

## Open questions

- Do the windows want images at all? A riced-desktop portfolio with clean typography
  may read better without screenshots, and 14 projects is a lot of images to keep
  current. Answering "no" here closes steps 3 and 4 rather than deferring them.
