---
description: Build the site. Default builds frontend + backend; pass "frontend", "backend", or "docker" to narrow.
---

Run the build(s) and report pass/fail with the first error if any. This is the
verification step — a change isn't done until this is green.

- **frontend** (default, always cheap):
  ```bash
  cd frontend && npm run build && npm run lint
  ```
- **backend** (default when C++ changed; needs the local vcpkg checkout):
  ```bash
  cd backend && cmake --preset ninja-multi-vcpkg && cmake --build --preset ninja-vcpkg-release
  ```
  If the local vcpkg checkout is missing, fall back to the docker build below
  instead of trying to install vcpkg.
- **docker** (`$ARGUMENTS` contains `docker` — slow, exercises the real deploy path):
  ```bash
  docker compose build
  ```

With no `$ARGUMENTS`, build frontend, and backend only if backend files changed in
the working tree or the task touched them.
