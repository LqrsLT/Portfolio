# website-remake

## Why

The current site (Home with typing animation, Projects grid, CV page) looks and
feels dated, and the code predates the project's conventions. Remake it into a
portfolio Lars is happy to put on a CV.

## Approach

Not decided yet — this plan is the anchor for that discussion. The infrastructure
groundwork (claude-kit plugins, rules, CI, prettier/eslint, clang-format) landed
on `main` on 2026-07-21; design and content work happens on `development` +
`feat/` branches from here.

## Steps

- [ ] Decide visual direction (see open questions) — use the `frontend-design` skill
- [ ] Decide page structure and content model
- [ ] Check the DB schema against the new content model
- [ ] Build the new layout shell (nav, footer, routing)
- [ ] Rebuild pages one by one behind the new design
- [ ] Delete legacy pages/components once replaced
- [ ] Release PR `development` → `main`, deploy to the Pi

## Decisions

- 2026-07-21: keep the stack (React + Vite + Tailwind 3, Crow backend, Postgres).
  Remake is design + content, not a rewrite of the plumbing. Tailwind 4 migration
  considered and parked; revisit only if the remake hits a v3 limitation.

## Open questions

- Visual direction: minimal/typographic? terminal-dev aesthetic? something playful?
  Dark-first or light-first? What's the accent palette?
- Single-page scroll or multi-page (current: Home / Projects / CV)?
- CV: keep as a page, or PDF download only?
- Which projects get featured, and do they need better imagery?
- TypeScript for the remake, or stay JSX?
