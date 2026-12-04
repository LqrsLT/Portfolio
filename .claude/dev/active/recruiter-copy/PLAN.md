# recruiter-copy

## Why

Lars, 2026-12-04: make the site's text better and longer, written for recruiters. They
want to see the projects, what he learned from each and why he built it, and more
about him.

The positioning moves up a level. The site says "happiest close to the metal" and
"embedded and full stack developer". Lars says he is happier higher up. He likes C++,
mostly for personal projects, but for work he would rather write Go or Rust, still
compiled. Right now he likes integration work best, which shows in EC-API-Design at
Digitect.

## Approach

- **Paragraphs.** The about intro and the project descriptions get a few short
  paragraphs (what it is, why, what he learned), split on a blank line. One helper
  splits them for the about, detail and cv windows. The terminal's `about` prints them
  with a blank line between. No schema change: `long_description` stays one column and
  the admin textarea keeps the blank lines.
- **Seed text** in `db/init.sql`: intro, cv profile, every project's long description,
  the Digitect description.
- **A domain for the new story**: `APIs and integrations`, tagged on Digitect, this site
  and the volumetric display (both serve a JSON API, the display also speaks Matter).
- **Everything else that says embedded**: page title, meta description, og text, the
  Person json-ld, the share image, the llms.txt tagline, the cv pdf.
- **The share image** has no source in the repo. It gets one, `og/og.html`, printed
  with chromium like the cv.
- Facts only from the repos, the READMEs and Lars. Anything inferred is listed below
  for Lars to check.

## Steps

- [ ] 1. Plan, branch `feat/recruiter-copy` off `development` (worktree, the main
      checkout is mid-rebase).
- [ ] 2. Paragraph helper, used in About, ProjectDetail and Cv. Terminal `about`
      prints paragraphs. Tests.
- [ ] 3. Seed copy and the new domain.
- [ ] 4. `index.html` head, `og/og.html` and a new `og.png`.
- [ ] 5. llms.txt tagline in `backend/src/llms/llms.cpp`.
- [ ] 6. `cv/cv.html` and a reprinted `cv.pdf`, still one page.
- [ ] 7. `npm run build`, `npm run lint`, `npm test`, typecheck, backend build.
- [ ] 8. After merge: the migration below on the Pi.

## Decisions

- GLOMIDCO stays off the site until the graduation internship is signed (Lars,
  2026-12-04).
- Rust is named as a preference, not as a skill. No project uses it, so the chip stays
  hidden.
- The section order and the project order stay as they are.

## For Lars to check

- (filled in while writing)

## Pi migration

(filled in once the seed text is final)
