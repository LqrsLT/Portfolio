# terminal-chat - one room, every terminal, ssh and browser alike

> **Parked 2026-11-22.** Built and working, then taken off `development` ahead of the
> website rework. The code is on branch `parked/terminal-chat`: the site with the room
> and without the ssh service. To bring it back, on a branch off `development`:
> `git revert $(git log -1 --format=%h --grep='remove the chat room' development)`,
> then refit it to whatever the rework changed. It brings back Catch2 and the backend's
> only tests with it.

## Why

Lars asked for it on 2026-08-02 while working on the site over ssh: a `send` command
that puts a line in front of everyone who has the site open or an ssh session running
at that moment. Not directed messages, not accounts, not persistent. One room.

It fits what already exists rather than bolting something on. The browser terminal and
the ssh terminal share a single command core, so a command written once shows up in
both. site-over-ssh proved that seam holds. This is the first feature that uses it for
something neither client could do alone.

## Approach

- **Every participant is one WebSocket to the C++ backend, including each ssh session.**
  The ssh service does not fan out to its own sessions. The backend sees N identical
  clients whether they arrived by browser or by ssh, so presence, rate limits and the
  breaker all work uniformly with no trust protocol between Node and C++.
- Crow ships `websocket.h` and `send_text` posts to the asio io_context, so broadcasting
  from a mutex-guarded room on any thread is safe. Verified in the header, not assumed.
- Three new backend file pairs, one responsibility each: `chat/room` holds subscribers
  and fans out, `chat/guard` decides whether a message is allowed, `chat/handle` mints
  the per-session name.
- Live only. Nothing is stored, so a joiner sees nothing from before they arrived and
  there is no history at rest to moderate.
- The browser socket lives at app level, not inside the Terminal component, because a
  visitor auto-joins on page load and the terminal may be closed.

## Wire protocol

JSON both directions, four types.

```
server -> client   {"type":"welcome","handle":"cyan-otter","present":4}
                   {"type":"presence","present":5}
                   {"type":"said","handle":"rust-heron","text":"hi"}
                   {"type":"notice","text":"too fast, wait a moment"}
client -> server   {"type":"say","text":"hi"}
```

A client renders its own line as `you` by comparing the handle against the one it got
in `welcome`. That is what keeps an echo distinguishable from a stranger without the
handle being an identity.

## Abuse control

All of it in `Guard`, applied to every client the same way:

- token bucket, 5 messages, refill one per 2s
- 200 character cap, and a message identical to your previous one is dropped
- printable ASCII only, `0x20` to `0x7e`. Anything else is refused with a notice
- global breaker: over 30 messages in 10s mutes the room for 10 minutes, says why, and
  self-heals
- `CHAT_ENABLED=false` makes the route accept and immediately answer "the room is closed"

Stripping control characters is not cosmetic. An unsanitised `\x1b[2J` in a message
clears the screen of every ssh session in the room. ASCII-only also removes `U+202E`,
which reverses displayed text, and the zero-width characters.

## Lifetime rule

`Room` holds raw `connection*`. Crow calls `onclose` before destroying a connection, so
removal happens inside `onclose` under the same mutex that guards broadcast. A closing
connection then blocks in `onclose` until an in-flight broadcast releases the mutex,
which means a pointer in the set is always live while it is being written to.

Getting this wrong is a use-after-free on the public API, so it is the one part worth
reviewing closely.

## Shared command layer

`send` and `who` go in `frontend/src/terminal/registry.ts`, so both clients inherit
them like every other command. Two changes to shared code:

- **`CommandContext` gains `rest: string`.** `run.ts` lowercases input before splitting,
  so `send Hi There` would arrive as `['hi','there']`. Commands carrying prose need the
  untouched string. Named `rest`, not `raw` as first written here: what a command wants
  is the input after the command word, and deriving that from the full line at every
  call site is worse than parsing it once.
- **`CommandActions` gains `sendMessage` and `presence`.** The browser wires them to the
  app-level socket, ssh to its per-session socket. Same seam site-over-ssh already used.

## Steps

- [ ] **1. Guard and handle in C++**, with Catch2 unit tests over the bucket, the dedupe,
      the ASCII filter and the breaker thresholds.
- [ ] **2. Room and the websocket route.** `CROW_WEBSOCKET_ROUTE` on `/api/chat`, removal
      inside `onclose` under the broadcast mutex.
- [ ] **3. Plumbing.** nginx upgrade headers for `/api/chat`, `CHAT_ENABLED` in compose.
- [ ] **4. Shared commands.** `raw` on `CommandContext`, `send` and `who`, `ORDER` updated.
- [ ] **5. Browser client.** App-level socket with reconnect backoff, incoming lines in
      the terminal, unread dot on the bar when the terminal is closed or on workspace 2.
- [ ] **6. ssh client.** One socket per session. Incoming lines erase the current line,
      print, then reprint the prompt and buffer with the cursor restored.
- [ ] **7. End to end.** Extend `ssh/scripts/smoke.mjs` to open two sessions, send from
      one, assert the other receives it.

## Decisions

All settled with Lars on 2026-08-02.

- **Bus in the C++ backend, not the Node ssh service.** Node was the smaller build: ssh
  sessions already live in that process and it needed no new dependency. Lars chose C++
  anyway, for one origin and because a working pub/sub in C++23 is a better thing to
  have on a portfolio than an `EventEmitter`. The cost is real and accepted.
- **One socket per ssh session rather than one per ssh container.** A single shared
  connection would have made the backend see all ssh users as one client, which breaks
  per-user rate limiting and presence and would need a trust protocol to fix.
- **Auto-assigned handle per session.** Lars first picked pure anonymity, then changed
  to handles a minute later. Three strangers with no names is unreadable, and a
  self-chosen nick invites someone setting theirs to "lars" on Lars's own portfolio.
- **Live only, no history.** A joiner sees nothing from before they arrived. Worst-case
  troll content has a lifetime of minutes and there is nothing stored to clean up.
- **Auto-join on page load.** Costs one held socket per browser tab, which is nothing at
  portfolio traffic. The alternative made the unread dot impossible.
- **Terminal plus unread dot, never a toast.** Anonymous stranger text must not land on
  top of a recruiter reading the CV.
- **Circuit breaker over a manual switch.** The breaker does the 3am work unattended.
  `CHAT_ENABLED` is the manual override and adds no credential to the ssh path, which
  site-over-ssh deliberately kept clean.
- **Catch2 added to `vcpkg.json`.** A rate limiter and a breaker are exactly where an
  off-by-one ships silently. Approved by Lars, per the no-new-dependencies rule.
- **Printable ASCII only**, over allowing Unicode with control characters stripped.

## Depends on

`feat/site-over-ssh`. The `ssh/` directory does not exist on `development` yet, so this
branches off site-over-ssh rather than development and has to merge after it.

## What the build taught us that the plan did not predict

- **A room cap was missing.** `Guard` limits one connection and the breaker limits the
  whole room, but nothing bounded how many sockets the room would hold. `MAX_MEMBERS`
  is 200. A per-IP cap would be the better tool and is not usable here: behind nginx,
  Crow's `get_remote_ip()` returns nginx's address, so every browser looks like one host.
  The breaker remains the real answer to a flood.
- **Turning a connection away has to happen outside the lock.** Crow's `close()` uses
  `asio::dispatch`, which runs inline when called from the io thread, and the close
  handler wants the same mutex `join()` holds. It does not deadlock today only because
  that path needs `has_recv_close_`. Too sharp to rely on, so the refusal is sent after
  the lock is released.
- **The ssh image needed two more files.** `tsconfig.json` and the Dockerfile list the
  shared sources one by one, so `chat/client.ts` and `chat/protocol.ts` had to be added
  to both. Only those two: `context.ts` and `ChatProvider.tsx` import React and must not
  reach the ssh build.
- **The backend image built the new test target and failed**, because the Dockerfile
  copies `src/` and not `tests/`, and cmake needs the sources present to configure. It
  now copies `tests/` and builds `--target main`, so the image still ships only a server.
- **The frontend lint caught the context file exporting a component and a hook**, which
  breaks fast refresh. Split into `chat/context.ts` and `chat/ChatProvider.tsx`.
- **The local cmake build tree was stale from the rename.** `backend/builds/` still
  pointed at `~/Projects/Zelf/website`, so every configure failed until `--fresh`.

## Open questions

- **ssh participation is public only once exposure is solved.** Browser to browser chat
  works the moment this deploys. ssh visitors can only join once `EXPOSURE.md` in
  site-over-ssh is answered, which is still Lars's call and blocks nothing here.
- **Does an empty room need to say so?** `who` answers on demand, but a visitor who runs
  `send` with nobody listening gets silence. The banner shows a count on connect. Whether
  `send` should also say "nobody is listening" is a judgement call left to the build.
