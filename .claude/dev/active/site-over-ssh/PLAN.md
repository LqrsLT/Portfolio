# site-over-ssh — `ssh larstokkie.nl` and get the portfolio in a terminal

## Why

Lars has wanted this since before the remake: it is the one idea that survived every
rewrite of `thoughts.md`. It also fits the site better now than when it was first
written down. The remake already has a terminal with a real command core, and the
content already comes from an API rather than from markup, so a text client is
mostly a second frontend over things that exist.

The pitch is the demo: a recruiter pastes one line into a terminal and the portfolio
is there, no browser.

## Shape, settled 2026-08-02

**Node with `ssh2`, binding the existing command core. Command loop only, not a TUI.**

Lars picked this over Go and Rust on 2026-08-02, after the deferral was lifted the
same day. The reasoning that decided it:

- The duplication cost is the axis that matters, and it is 647 lines: `registry.ts`
  432, `search.ts` 96, `run.ts` 73, `host.ts` 46. Go or Rust means writing all of it
  twice and hand-syncing it forever. Node means an import.
- Memory safety, the argument for Rust, buys little here. The only place hostile bytes
  get decoded is the ssh protocol itself, and that lives in the library in all three
  languages. Our code is a line loop over strings calling an HTTP API.
- The cost accepted in exchange: a Node runtime on the Pi for one feature, roughly
  50MB of `node:22-alpine` next to the postgres, C++ and nginx containers already
  there.

Go or Rust would have been the better answer for a full TUI, where rendering is the
bulk of the work and none of it is shared. That is why the scope question was asked
alongside the language one.

## Why the core binds cleanly

Checked against the tree on 2026-08-02, not assumed. `frontend/src/terminal/` imports
nothing but `../api/types`, a type-only `WorkspaceId`, and the pure `yearRange`. No
React, no DOM.

Better than that, `run.ts` already takes its dependencies as arguments:

```ts
export interface RunDeps { api: CommandApi; actions: CommandActions; signal?: AbortSignal }
export async function runInput(input: string, { api, actions, signal }: RunDeps)
```

`CommandApi` is five fetch functions and `CommandActions` is the window-manager verbs.
The ssh server supplies its own of each and the whole registry works unchanged. This
was a deliberate design choice when the terminal was built, and it is the payoff.

## The three commands that do not translate

Every command is content except three, which drive the window manager. Over ssh there
are no windows.

| command | web behaviour | over ssh |
|---|---|---|
| `open <slug>` | opens a project window, prints "Opened X." | print the project detail inline |
| `map` | switches to workspace 2, prints "Switched to workspace 2." | not registered, so `help` never offers it |
| `admin` | opens the login window (arrives with PR #12) | **not registered.** See below |

`admin` staying out is a security decision, not a scope one. The admin console is the
site's first write path and its login belongs on the HTTPS origin, not on an anonymous
ssh session that authenticates nobody.

Overriding needs a four-line change, because `run.ts:resolve()` reads the `COMMANDS`
record through a hardcoded import. Give `resolve` and `runInput` an optional registry
argument that defaults to `COMMANDS`, and the web path is untouched while ssh passes
`{ ...COMMANDS, open: sshOpen }` minus the two it drops. No open PR touches `run.ts`,
so the conflict risk is nil.

## Layout

```
ssh/
  package.json        ssh2, plus tsc and the type packages to build
  Dockerfile          multi-stage: tsc build, then node:22-alpine
  tsconfig.json       includes ../frontend/src/terminal and ../frontend/src/api
  src/server.ts       ssh2 Server, anonymous auth, connection caps
  src/session.ts      the line loop: prompt, runInput, render, repeat
  src/registry.ts     COMMANDS with open replaced, map and admin dropped
  src/actions.ts      CommandActions for a client with no windows
  src/api.ts          CommandApi against http://website-backend:5000
  src/ansi.ts         Segment[] -> ANSI, or plain when the client says so
```

The docker build context has to be the repo root rather than `ssh/`, because the image
needs `frontend/src/terminal/` too. That is a `context: .` plus `dockerfile: ssh/Dockerfile`
in the compose service, unlike the other two services.

## Steps

- [x] **1. Pick the shape.** Node with `ssh2`, command loop. Settled 2026-08-02.
- [ ] **2. Prove the loop**: connect, print a banner, run `about`, disconnect.
      This is the step that finds out whether `ssh2` behaves, and it is worth doing
      before anything else is written.
- [ ] **3. Bind the commands.** `src/api.ts`, `src/actions.ts`, the registry override,
      and the optional-registry argument in `run.ts`.
- [ ] **4. ANSI rendering** that degrades: colour when the terminal says it can, plain
      text when it cannot, and a sane width when the window is narrow.
- [ ] **5. Harden and containerise** per the security section.
- [ ] **6. Publish the invitation.** It is worthless if nobody knows to try it, so the
      bar or the web terminal's welcome should mention it.

Steps 2 to 5 are all testable locally with `ssh -p 2222 localhost` against the compose
stack. Nothing here needs the Pi. Step 6 and anything public do.

## Segment rendering

`Segment` is a discriminated union built for a browser, and each arm needs an answer:

- `text` — printed.
- `command` — clickable in the web terminal. Over ssh, print the label and let the
  visitor type it. Underline it when colour is on, so it still reads as an offer.
- `link` — OSC 8 hyperlinks where the terminal supports them, falling back to printing
  the href. `contact` is the command that cares, and a mailto that cannot be clicked
  should still be readable and copyable.

## The security part, which is the whole risk

This is the first thing on the site that accepts inbound connections other than
HTTP, and an ssh port on a home Raspberry Pi is a real target.

- Anonymous auth only. No passwords, no keys, no accounts. Every connection is the
  same anonymous session, so there is nothing to guess.
- Not the machine's own sshd, and not port 22. A separate process on a separate
  port, so a bug in it cannot become shell access to the Pi.
- The session runs one command loop and never touches a shell, a file path or a
  subprocess. There is no escape hatch to harden because there is nothing to escape
  into. `parse()` splits on whitespace and looks the first word up in a record. It
  never evaluates.
- Rate limit connections, and cap session length and output size.
- Run it as an unprivileged user in its own container, like everything else.
- `admin` is not in the ssh registry. The write path stays on the authenticated
  HTTPS origin.
- Only the ssh port is published. The container reaches the backend over the compose
  network, so ssh being reachable does not make the API reachable.

**Host key persistence.** The server needs a host key, and it has to survive a
container restart or every returning visitor gets a "host key changed" warning, which
is exactly the warning people should never be trained to ignore. Generate on first
boot into a named volume. The key is not a secret in the credential sense, but it does
not belong in git either.

## The dependency

`ssh2@1.17.0`, checked on 2026-08-02:

- 10.7M downloads a week, 1.1MB unpacked, two runtime deps (`asn1`, `bcrypt-pbkdf`).
- Last published 2026-05-13. One maintainer, mscdex, which is the single-maintainer
  risk worth naming out loud.
- The LICENSE file is MIT, but `package.json` declares no `license` field, so the
  registry reports "None". Not a legal problem, but it is why any licence audit will
  flag it.
- It has an `install` lifecycle script (`node install.js`) that builds an optional
  native crypto accelerator from `cpu-features` and `nan`. **Install with
  `--omit=optional`**: it keeps the image small, avoids a node-gyp toolchain in the
  build, avoids a compile step on ARM, and the pure-JS fallback is far quicker than
  anything a portfolio needs.

Build-time additions beyond the approved `ssh2`: `typescript` (already in the repo at
v6.0.3), `@types/node`, `@types/ssh2`. None ships in the running image.

## Sequencing against the merge queue

Three open PRs touch the terminal core: #9 site-assets and #11 content-model change
`registry.ts`, and #12 admin-console changes `registry.ts`, `search.ts`, `api/client.ts`
and `terminal/types.ts`.

Checked what that actually costs, rather than guessing: `Segment`, `Line` and
`CommandResult` are untouched by all three, and admin-console only *adds* `openAdmin`
to `CommandActions`. So `ansi.ts`, `session.ts` and `server.ts` are safe to write now,
and the exposure is confined to the binding layer:

- `openAdmin` arrives on `CommandActions` and ssh needs a refusing implementation.
  One line, and the plan already says `admin` is not registered.
- content-model reshapes `api/types.ts`. `src/api.ts` is a generic `request<T>`, so the
  types flow through without edits.

That is small enough to build against today's tree and absorb the merges.

## Decisions

- **Anonymous only.** A portfolio has nothing to authenticate and every credential is
  a liability.
- **Same API for both clients.** Two content sources would drift within a month.
- **Node, command loop only.** 2026-08-02, above.
- **ssh writes its own `src/api.ts` rather than reusing `api/client.ts`.** The client
  hardcodes relative `/api/...` paths, which is correct for the browser and useless
  from a container. Parameterising it would touch a file that PR #12 already edits, to
  save about 40 lines. Not worth the conflict.
- **`admin` is not reachable over ssh.**
- **Deferred on 2026-08-01, lifted on 2026-08-02.** The deferral reasoning was: it
  opens an inbound port, it needs a new dependency, and the domain question cannot be
  answered from inside the repo. All three still hold, but they gate *exposure*, not
  *building*. Steps 2 to 5 are local work. Step 6 waits.

## Open questions

- **Does the whole wm translate, or only the content?** Answered for now: only the
  content. A tiled desktop in ANSI is a much bigger project, and the window manager's
  signature moves (the toss, the seam drag) are mouse gestures with no keyboard
  equivalent yet.
- Is a domain pointed at the Pi already, and is the ISP letting a second port
  through? Still open, still Lars's to answer, and it only blocks step 6.
- What does the banner say? It is the first thing anyone sees and it is the whole
  demo. Worth more than a default.
