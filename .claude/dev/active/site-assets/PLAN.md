# site-assets — the two content gaps a visitor can see

## Why

Both are blocked on Lars producing a file, not on code. They are tracked here so the
release does not quietly ship with a dead download button.

## The gaps

- **`frontend/public/cv.pdf` does not exist.** The cv window's download button and
  the terminal's `cv` command both link to it. Today that is a 404 on a prominent
  button.
- **No project imagery.** `image_path` is empty for every project and no window
  renders an image yet. The schema has carried `image_path` and `alt_image` since the
  original site.

## Steps

- [ ] **1. Decide what the cv button does until the PDF exists.** Shipping a button
      that 404s is worse than not shipping the button. Either hide it when the asset
      is missing, or hold the release until the file lands.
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

## Open questions

- Do the windows want images at all? A riced-desktop portfolio with clean typography
  may read better without screenshots, and 14 projects is a lot of images to keep
  current. Answering "no" here closes steps 3 and 4 rather than deferring them.
