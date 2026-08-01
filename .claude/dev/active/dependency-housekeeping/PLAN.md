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
  inside the current majors: vite 7.3.6, rollup 4.62.4, postcss 8.5.25, so no
  breaking bump to argue about. `package.json` is untouched, the change is entirely
  in `package-lock.json`. Rollup went five minors, not to the advisory's minimum
  4.58.1, which is the largest single move in the lockfile diff.
- **One package is new rather than bumped**: `@napi-rs/lzma-linux-x64-gnu`, which
  rollup 4.62.4 declares as an optional dependency. It is dev only, so it never
  reaches the browser bundle, and it is gated on linux x64, so the Pi's arm64 build
  skips it. Called out because the supply chain rule asks about new dependencies and
  it is the one line in the diff that is not a version bump.
- **vcpkg is pinned** to tag `2026.07.29`, which is what an unpinned clone was
  resolving to anyway, so the pin freezes today's toolchain rather than moving it.
  The clone is shallow and single-branch now, which also makes the image build
  faster. The commit behind the tag is in a comment next to it.
- **`update-browserslist-db` had nothing left to do**: caniuse-lite was already
  current at 1.0.30001806, unchanged by the audit fix, and the tool reported "no
  target browser changes".
- Verified: `docker compose build website-backend` succeeds against the pinned
  toolchain, frontend `npm run build` and `npm run lint` are green, and all 332 tests
  pass on the updated dependencies.

## Answer to the open question

Manual is fine. The pin is one line and a rebuild proves it, so a bot to bump it
would be more machinery than a personal site needs. Revisit if the pin ever goes
stale enough to break a build.

## A timer leak the bump uncovered, 2026-08-01

CI went red on this branch with every test passing: vitest caught one unhandled
`ReferenceError: window is not defined` from `useThrowGesture`, so the run exited 1
on 332 green tests.

`useThrowGesture` starts a timeout to clear the flying card and never cleared it on
unmount. When the component goes away with a card still in flight, the timer still
fires and calls `setFlying` into React. In a test run the jsdom environment is gone
by then and React's `getCurrentEventPriority` reads `window`, hence the error. In a
browser it is the same leak wearing a quieter face: a state update on a component
that is no longer mounted.

Two things worth writing down:

- **It is not this branch's bug.** `useThrowGesture.ts` is byte identical to
  `development`, and the test stack did not move at all: vitest 4.1.10, jsdom 29.1.1,
  react-dom 18.3.1, `@testing-library/react` 16.3.2 are unchanged in the lockfile.
  What moved was the transform pipeline, vite 7.3.1 to 7.3.6, rollup 4.57.0 to
  4.62.4, babel core 7.29.0 to 7.29.7 and the parser packages to 7.29.8, postcss
  8.5.6 to 8.5.25. That changed run timing,
  and the leak is a race between the pending timer and environment teardown, so the
  timing shift is what made it show.
- **It is a race, so a green run proves nothing.** It does not reproduce locally,
  where the suite takes 6s against CI's 26s. The regression tests therefore assert
  the invariant rather than the symptom: after unmount, `vi.getTimerCount()` is 0.
  That fails deterministically without the fix.

Fixed with an unmount cleanup that clears the pending timeout.
