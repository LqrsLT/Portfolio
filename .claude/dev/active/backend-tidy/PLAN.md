# backend-tidy

## Why

Code review on 2026-11-22. Two small backend issues, neither blocking the release.
Parked here until after it. Branch: `fix/backend-tidy`.

- **`in_transaction` exists three times**, in `queries.cpp`, `auth.cpp` and
  `content.cpp`. Each copy locks, connects, opens a `pqxx::work`, commits on success
  and catches pqxx exceptions. They differ only in the error type, so a fix to one
  can miss the other two.
- **A repeated tag in an admin save is a 400.** `content.cpp:274` inserts with
  `ON CONFLICT DO NOTHING RETURNING skill_id`. The second copy of a tag returns no row,
  which the code reads as "not a skill", so the whole save fails with "invalid input".

## Approach

- One header-only template in `database/transaction.hpp`, taking the build function
  plus the two error values to return on a connection failure and on a query failure.
  `queries.cpp` passes `CONNECTION_FAILED` / `QUERY_FAILED` to keep the difference its
  log uses today. Auth and content pass their own `QUERY_FAILED` for both. This is
  still the one place pqxx exceptions are caught.
- Drop repeated tags during validation, keeping the first one in order, so a repeat
  is ignored instead of refused. A tag that is not a skill is still a 400.

## Steps

- [ ] **1. `database/transaction.hpp`**, then switch all three callers over and delete
      the copies.
- [ ] **2. Drop repeated tags** in `save_project` validation.
- [ ] **3. Verify:** CMake build (or `docker compose build portfolio-backend`). Then
      by hand: `/api/projects`, `/api/cv`, a login, a save with a repeated tag (now
      200), a save with an unknown tag (still 400).

## Decisions

- No backend test target here. One would need a test framework from vcpkg, which is a
  new dependency and needs approval first.
