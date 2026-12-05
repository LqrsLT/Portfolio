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

Lars, 2026-12-05: add the Readest fork that adds the Kokoro voice (`~/Projects/Zelf/Read`,
the app is MyReadest on his phone). "It is a good project". Same branch.

Lars, 2026-12-05: "add more skills, like myreadest added a few around local ai".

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
- **A new project, MyReadest**: the Readest fork with Kokoro on the device. Facts from
  the Read repo's `.claude/docs/product.md`, `readest-tts.md` and plans 02 to 04, and
  its diff against `upstream/main` (TypeScript and React, a Pi deploy in Docker).
  Tagged TypeScript, React, Docker and APIs and integrations.
- **More skills**, each backed by a repo:
  - MyReadest: Local AI, ONNX Runtime, WebGPU, WebAssembly (the worker's CPU
    fallback), Raspberry Pi, Bash/Shell (three scripts), Linux and Automated testing.
  - Volumetric display: FreeRTOS (`xTaskCreate` in `main.cpp`).
  - RGB lamp: Electronics (PT4115 drivers, 2N7002 on the dim pins, optocouplers).
  - This site: Raspberry Pi, Web security (TOTP login, bcrypt, rate limits, headers) and
    Automated testing (28 test files).
  - Haskell platformer: Functional programming.
  - WorldMap: GIS (geopandas, rasterio, pyproj, shapely) and Automated testing (pytest).
  - Logo: SVG.
  - Digitect: OpenAPI and AsyncAPI, the formats EC-API-Design exports.
  - A project's chips follow `sort_order` across kinds, so the domains move up to 80 on
    and the new tools take 39 to 46. Chips still read languages, then tools, then
    domains. JavaScript is language 13.
- **The share image** has no source in the repo. It gets one, `og/og.html`, printed
  with chromium like the cv.
- Facts only from the repos, the READMEs and Lars. Anything inferred is listed below
  for Lars to check.

## Steps

- [x] 1. Plan, branch `feat/recruiter-copy` off `development` (worktree, the main
      checkout is mid-rebase).
- [x] 2. Paragraph helper, used in About, ProjectDetail and Cv. Terminal `about`
      prints paragraphs. Tests.
- [x] 3. Seed copy and the new domain.
- [x] 3a. MyReadest as a project: seed row, tags, second in the list.
- [x] 4. `index.html` head, `og/og.html` and a new `og.png`. The tagline turns off the
      font's ligatures, which drew `C++` with the two plus signs joined.
- [x] 4a. More skills: the new rows and tags above. 67 tags seed, 41 chips show
      (was 25).
- [ ] 4b. No joined glyphs in the mono font, site wide (Lars, 2026-12-05): JetBrains
      Mono draws `C++` with the plus signs joined, in the skill chips too.
      `fontFeatureSettings: '"calt" 0'` on `fontFamily.mono` in `tailwind.config.js`.
      Tested: `"calt" 0` stops `++`, `->` and `==` joining, `"liga" 0` does not. The
      `font-mono` utility and preflight's `code, pre` carry it, and form fields inherit
      it, so the terminal's input line is covered too.
- [x] 5. llms.txt tagline in `backend/src/llms/llms.cpp`.
- [ ] 6. `cv/cv.html` and a reprinted `cv.pdf`, still one page. MyReadest may earn a
      line in its projects.
- [ ] 7. `npm run build`, `npm run lint`, `npm test`, typecheck, backend build.
- [ ] 8. After merge: the migration below on the Pi.

## Decisions

- GLOMIDCO stays off the site until the graduation internship is signed (Lars,
  2026-12-04).
- Rust is named as a preference, not as a skill. No project uses it, so the chip stays
  hidden.
- The section order and the project order stay as they are.
- MyReadest goes in second, after Kalai. The other projects keep their order behind it.
- MyReadest gets no link while `LqrsLT/read` is private.
- Lars's own title is Software Engineer (Lars, 2026-12-05): page title, meta and og text,
  the json-ld `jobTitle`, the share image, the llms.txt tagline, the cv profile and the
  cv pdf's header. The Digitect row, the intro's "software developer at Digitect" and the
  cv's job line keep "Software Developer": that is the job's own title (it was "Software
  Developer Intern" until 2026-12-01).
- Not tagged on MyReadest: Rust and Tauri. The app is built on them, but the fork's
  changes hold no Rust, and the Android build only drives Tauri's CLI.
- Kalai gets no new skills: its child theme is not on disk to check.
- JavaScript and Next.js stay off MyReadest, they oversell it (Lars, 2026-12-05). Their
  skill rows go too, nothing else used them.
- OpenAPI and AsyncAPI stay on Digitect. Lars never worked on those exports himself,
  but keeps the tags (2026-12-05).

## For Lars to check

- Is the Digitect title still Software Developer? If it is Software Engineer too, the
  job row, the intro and the cv's job line change with it.

- MyReadest: its title, its place in the list, and no link (the repo is private; it can
  link once public).
- MyReadest's lessons: small edits to upstream files, and the GPU gibberish fix. Others
  on hand: one cache key so PC audio plays on the phone, and a cache that failed
  silently after a crash (plan 04).

## Pi migration

(filled in once the seed text is final)

- MyReadest: first move the projects from `sort_order` 1 up by one, then insert the row
  with the sequence's id, then its four tags.
- More skills: `UPDATE skills SET sort_order = sort_order + 40 WHERE kind = 'domain'`,
  then insert the 13 new skill rows, then every new `project_skills` pair (by slug, as
  in `init.sql`, so the ids on the Pi do not matter).
