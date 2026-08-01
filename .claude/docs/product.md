# Product — what this site is

Lars's personal portfolio website. It exists to show who Lars is and what he has
built: projects (ESRead, ESCam, Buddy, trading experiments, ...), skills, a CV,
and a way to get in contact. Audience: recruiters, collaborators, curious people
who got the link.

Content is data, not markup: the `about`, `skills`, and `projects` tables in
Postgres feed the pages through the C++ API, so adding a project means a DB row,
not a code change.

## Status: built, not yet released

The remake ran from 2026-07-21 over four phases and is merged into `development`.
The legacy pages (Home with the typing animation, Projects grid, CV page) are gone,
deleted in phase 2. The site is now a window-manager portfolio: see `design.md` for
what it looks like and `frontend-architecture.md` for how it is put together.

What is left is the release itself, sequenced in `.claude/dev/active/release/`. The
build history is in `.claude/dev/closed/website-remake/`.

Two content gaps are still open and visible to a visitor: `frontend/public/cv.pdf`
does not exist, and no project has imagery. Both are tracked in
`.claude/dev/proposed/site-assets/`.

## What "done" means

A version of the site Lars is happy to link on a CV: distinctive look (not
template-grade), fast on a phone, accessible, deployable to the Raspberry Pi with
`docker compose up`.

## Non-goals

- No CMS/admin UI — content changes via SQL are fine at this scale. Being
  revisited: see `.claude/dev/proposed/admin-console/`.
- No user accounts, comments, or analytics platforms.
- No blog (unless the remake decides otherwise).
