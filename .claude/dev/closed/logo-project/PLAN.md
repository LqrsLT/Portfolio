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

- [x] 1. Logo repo: plan in its own `.claude/dev/`, rename the branch, README,
      LICENSE, tile SVG, rules. Render the tile and look at it. Push.
- [x] 2. Logo repo: description, topics, homepage, public, protect `main`.
- [x] 3. Portfolio: seed row on `feat/logo-project`, checked against a throwaway
      Postgres, commit. Lars pushes, PR into `development`.
- [x] 4. After merge: the same rows into the Pi's database, check `/api/projects`.
      Done 2026-12-01 after PR #15: one transaction built from the merged seed,
      `setval` to 8. `/api/projects` lists `logo` seventh with Python and the link.
- [ ] 5. Release PR into `main` with whatever else is on `development`.

## Done, 2026-12-01

- **Logo repo**, pushed to `main` (`7946274`): README with the mark, how the arcs are
  built and how to run it; LICENSE with the MIT text for the code under a preface that
  keeps the mark reserved; `dist/logo-oneline-arc-tile.svg`; rules say `main` and
  push. GitHub reads the license as `NOASSERTION` because of the preface, a bare MIT
  file would arguably cover the logo too, so the preface stays.
- **GitHub**: default branch `main`, public, description, homepage, topics `logo`,
  `svg`, `python`, `generative-design`, `geometry`. `main` protection: no force push, no
  deletion, admins included, no required PR or checks.
- **Seed** on `feat/logo-project`: id 7, sort order 6, Python, the repo link. Checked in
  a throwaway `postgres:16-alpine` on the Pi with the compose file order (`01-init.sql`,
  `02-role.sh`): no errors, and `portfolio_app` reads the new row with its skill and
  link. Local docker was not reachable from this session.

The live rows, for step 4:

```sql
BEGIN;
INSERT INTO projects (id, slug, kind, company, start_year, end_year, title, short_description, long_description, sort_order)
SELECT 7, slug, kind, company, start_year, end_year, title, short_description, long_description, sort_order
FROM (VALUES ('logo', 'project', NULL::text, 2026, 2026, 'Logo Generator',
  'The mark on this site, generated from exact circular arcs.',
  '<long description from db/init.sql>', 6))
  AS v(slug, kind, company, start_year, end_year, title, short_description, long_description, sort_order);
INSERT INTO project_skills (project_id, skill_id) SELECT 7, id FROM skills WHERE slug = 'python';
INSERT INTO project_links (project_id, link_type, label, url) VALUES (7, 'github', 'LqrsLT/Logo', 'https://github.com/LqrsLT/Logo');
SELECT setval('projects_id_seq', (SELECT MAX(id) FROM projects) + 1);
COMMIT;
```

Check first that id 7 is free on the Pi: the admin may have added a project since.

## Decisions

- **Own entry, not a line under "This website"** (Lars).
- **MIT for the code, the mark reserved** (Lars). Anyone may reuse the generator, not
  the logo.
- **Protection without required PRs.** Lars works on `main` there and lets Claude
  push, so a required PR would block that.

## Open questions

- None yet.
