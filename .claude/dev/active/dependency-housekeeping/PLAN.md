# dependency-housekeeping — three chores that predate the remake

## Why

Three small maintenance items that have been carried along since before the remake
and keep showing up in review notes. None of them blocks anything; all of them are
the sort of thing that is cheap now and annoying later.

## Steps

- [x] **1. `npm audit`.** 5 dev-time high advisories. Dev-time, so nothing ships to
      the browser with them, which is why this has been deferred. Check whether
      `npm audit fix` resolves them without a breaking major bump, and write down
      what is left and why if anything survives.
- [x] **2. Pin the vcpkg clone.** `backend/Dockerfile` clones vcpkg unpinned, so a
      rebuild can pick up a different toolchain than the last one and the build stops
      being reproducible. Pin to a commit or a release tag.
- [x] **3. `npx update-browserslist-db`.** Carried since the phase 1 review.

## Decisions

- **Grouped rather than three separate folders.** Each is a single commit with no
  design in it, and none is worth its own plan.

## Open questions

- Does the vcpkg pin want a renovate-style bump later, or is a manual pin fine for a
  personal site? Manual is the assumption until it becomes annoying.

## What was done, 2026-08-01

- **`npm audit fix` cleared all six advisories** and nothing survived. It stayed
  inside the current majors: vite 7.3.6, rollup 4.58.1, postcss 8.5.25, so no
  breaking bump to argue about. `package.json` is untouched, the change is entirely
  in `package-lock.json`.
- **vcpkg is pinned** to tag `2026.07.29`, which is what an unpinned clone was
  resolving to anyway, so the pin freezes today's toolchain rather than moving it.
  The clone is shallow and single-branch now, which also makes the image build
  faster. The commit behind the tag is in a comment next to it.
- **`update-browserslist-db` had nothing left to do**: caniuse-lite came along with
  the audit fix, and it reported "no target browser changes".
- Verified: `docker compose build website-backend` succeeds against the pinned
  toolchain, frontend `npm run build` and `npm run lint` are green, and all 332 tests
  pass on the updated dependencies.

## Answer to the open question

Manual is fine. The pin is one line and a rebuild proves it, so a bot to bump it
would be more machinery than a personal site needs. Revisit if the pin ever goes
stale enough to break a build.
