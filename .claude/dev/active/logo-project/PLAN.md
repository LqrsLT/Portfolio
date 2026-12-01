# logo-project

## Why

Lars, 2026-12-01: add the logo generator (`LqrsLT/Logo`) to the site as a project,
make the repo public, protect its main branch and make it a good repo. It was offered
in `closed/project-refresh/` on 2026-11-22 and declined then. Today it generated the
favicon, and it already draws the site's logo, so it has a story on this site.

Recommended folding it into "This website" as one line. Lars picked its own entry.

## Approach

- **Its own project row**, id 7, slug `logo`, sort order 6, after WorldMap. Skill:
  Python. One GitHub link. Copy says what it does and how it ties to this site, no
  more than it does: exact arcs, one stroke ordered for the draw-on, prompts that
  explain themselves, validated colour.
- **Seed and live in step.** `db/init.sql` on `feat/logo-project`, PR into
  `development`. The Pi's database does not re-run the seed, so the same rows go in
  there by hand after the merge.
- **The Logo repo**, where Lars lets Claude work on `main` and push:
  - default branch `variant/oneline-arc` renamed to `main`
  - a root `README.md`: what the mark is, how the arc version is built, how to run the
    generator, which file is which, the license
  - `LICENSE`: MIT for the code, the mark itself all rights reserved
  - `dist/logo-tile.svg`: the favicon tile, so the README has an image that shows on
    GitHub's light and dark themes. Every other SVG in `dist/` is a white stroke
  - its `.claude` rules updated: `main`, Claude may push, and the favicon now exists
  - description, topics, homepage `https://larstokkie.com`
  - public, then `main` protected against force pushes and deletion. No required PR,
    since Claude pushes to `main` directly
- History was scanned before going public: no secrets, no large files. The only
  personal data is the author email, already public in the site's json-ld.

## Steps

- [ ] 1. Logo repo: plan in its own `.claude/dev/`, rename the branch, README,
      LICENSE, tile SVG, rules. Render the tile and look at it. Push.
- [ ] 2. Logo repo: description, topics, homepage, public, protect `main`.
- [ ] 3. Portfolio: seed row on `feat/logo-project`, checked against a throwaway
      Postgres, commit. Lars pushes, PR into `development`.
- [ ] 4. After merge: the same rows into the Pi's database, check `/api/projects`.
- [ ] 5. Release PR into `main` with whatever else is on `development`.

## Decisions

- **Own entry, not a line under "This website"** (Lars).
- **MIT for the code, the mark reserved** (Lars). Anyone may reuse the generator, not
  the logo.
- **Protection without required PRs.** Lars works on `main` there and lets Claude
  push, so a required PR would block that.

## Open questions

- None yet.
