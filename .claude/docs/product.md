# Product — what this site is

Lars's personal portfolio website. It exists to show who Lars is and what he has
built: projects (ESRead, ESCam, the Terberg double stack detection, ...), skills, a CV,
and a way to get in contact. Audience: recruiters, collaborators, curious people
who got the link.

Content is data, not markup: the `about`, `skills`, and `projects` tables in
Postgres feed the pages through the C++ API, so adding a project means a DB row,
not a code change.

## Status: remake in progress (started 2026-07-21)

The current site (Home with typing animation, Projects grid, CV page) is **legacy**
and will be replaced. The remake happens on the `development` branch; nothing about
the new look, structure, or content has been decided yet.

Open product questions live in `.claude/dev/active/website-remake/PLAN.md`. Until
they're answered, treat these as undecided:

- Visual direction (the whole point of the remake)
- Page structure (single-page vs. current three pages)
- Whether the CV stays a page or becomes a PDF download
- What of the DB schema survives the new content model

## What "done" means

A version of the site Lars is happy to link on a CV: distinctive look (not
template-grade), fast on a phone, accessible, deployable to the Raspberry Pi with
`docker compose up`.

## Non-goals

- No CMS/admin UI — content changes via SQL are fine at this scale.
- No user accounts, comments, or analytics platforms.
- No blog (unless the remake decides otherwise).
