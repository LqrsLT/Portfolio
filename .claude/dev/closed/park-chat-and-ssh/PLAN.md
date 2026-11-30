# park-chat-and-ssh

## Why
Lars, 2026-11-22: "remove the chat function and the ssh from development, keep them in
side branches". The ssh service cannot go live without a public IP, and the website is
about to be reworked before release. Both features stay in git, parked on their own
branches, so they can come back later.

## Approach
- Two side branches hold the code as it worked, named after their plan folders:
  - `parked/site-over-ssh` at the last commit with ssh and chat both in.
    The ssh service needs the chat room (every session joins it), so it parks with it.
  - `parked/terminal-chat` at the commit that removes ssh: the website with the chat
    room and no ssh service.
- Removal happens on `development` directly, as Lars asked. ssh first, then chat, so
  every commit in between still builds.
- The two plan folders move from `dev/active/` back to `dev/proposed/`, with a note at
  the top saying where the code is and how to bring it back.

## What goes
ssh:
- `ssh/` (tracked files), the `portfolio-ssh` service and `sshkeys` volume in
  `docker-compose.yml`, the root `.dockerignore` (only the ssh build used the repo root).

chat:
- backend: `src/chat/`, the `/api/chat` websocket route and its constants in `main.cpp`,
  the chat tests (the only backend tests), the test target, Catch2 in `CMakeLists.txt`
  and `vcpkg.json`, the `COPY tests/` line in the Dockerfile, `CHAT_ENABLED` in compose.
- nginx: the `/api/chat` location block.
- frontend: `src/chat/`, the `ChatProvider` in `main.tsx`, chat lines in the terminal,
  `send` and `who`, `sendMessage` and `presence` on `CommandActions`, the bar's unread dot.

## What stays
- `run.ts` keeps the optional registry argument and `parse` keeps `rest`. Both are
  generic, harmless, and exactly what ssh needs when it comes back.
- Untracked files under `ssh/` (`node_modules`, `dist`) stay on disk, and the
  `.gitignore` line for the keys stays so they never get committed again.

## Steps
- [x] Plan committed on `development`
- [x] `parked/site-over-ssh` branch created
- [x] ssh removed, committed
- [x] `parked/terminal-chat` branch created at that commit
- [x] chat removed, committed
- [x] frontend build, lint and typecheck green; backend CMake build green (tests: see Notes)
- [x] plan folders moved to `proposed/` with parked notes, CLAUDE.md points at them

## Bringing one back
On a branch off `development`, `git revert` the removal commit, then fix whatever the
rewrite has moved in the meantime. Bring chat back before ssh, ssh depends on it.
`git diff development parked/<slug>` shows everything that was taken out.

## Notes
- Removed in `chore: remove the ssh service, parked on parked/site-over-ssh` and
  `chore: remove the chat room, parked on parked/terminal-chat`. Commit messages, not
  hashes, because the history was rewritten afterwards.
- Frontend typecheck, lint and build green, backend CMake build green.
- 30 frontend tests fail in `Desktop.test.tsx` and `hints.test.ts`, and they failed the
  same way before this change (checked on `parked/terminal-chat`). Not caused here.
- A private ssh host key, `ssh/.keys/host_ed25519`, was tracked despite the
  `.gitignore` line, on `origin/development` and five feature branches. Dev-only key,
  never deployed, repo private. Lars chose to purge it from history with
  `git filter-repo` and force-push the affected branches. GitHub keeps `refs/pull/*`
  for PRs 9, 10, 11, 12 and 16 read-only, so those still hold it until GitHub support
  removes them.

## Decisions
- Branches use a `parked/` prefix, not `feat/`, so nobody mistakes them for work
  waiting on a PR.
- Lars pushes the parked branches himself, alongside the history rewrite.
