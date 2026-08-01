# dependency-housekeeping — three chores that predate the remake

## Why

Three small maintenance items that have been carried along since before the remake
and keep showing up in review notes. None of them blocks anything; all of them are
the sort of thing that is cheap now and annoying later.

## Steps

- [ ] **1. `npm audit`.** 5 dev-time high advisories. Dev-time, so nothing ships to
      the browser with them, which is why this has been deferred. Check whether
      `npm audit fix` resolves them without a breaking major bump, and write down
      what is left and why if anything survives.
- [ ] **2. Pin the vcpkg clone.** `backend/Dockerfile` clones vcpkg unpinned, so a
      rebuild can pick up a different toolchain than the last one and the build stops
      being reproducible. Pin to a commit or a release tag.
- [ ] **3. `npx update-browserslist-db`.** Carried since the phase 1 review.

## Decisions

- **Grouped rather than three separate folders.** Each is a single commit with no
  design in it, and none is worth its own plan.

## Open questions

- Does the vcpkg pin want a renovate-style bump later, or is a manual pin fine for a
  personal site? Manual is the assumption until it becomes annoying.
