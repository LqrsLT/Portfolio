# site-over-ssh — `ssh larstokkie.com` and get the portfolio in a terminal

> **Parked 2026-11-22.** Built and working, then taken off `development`: there is no
> public IP to point `ssh larstokkie.com` at, and an HTTP tunnel does not carry raw ssh.
> The code is on branch `parked/site-over-ssh`, chat included, since every session joins
> the room. To bring it back, bring `terminal-chat` back first, then on a branch off
> `development` revert the removal:
> `git revert $(git log -1 --format=%h --grep='remove the ssh service' development)`.
> A dev host key under `ssh/.keys/` was once committed by mistake and purged from history.
> Never commit one again; the container generates its own on a volume.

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
  src/api.ts          CommandApi against http://portfolio-backend:5000
  src/ansi.ts         Segment[] -> ANSI, or plain when the client says so
```

The docker build context has to be the repo root rather than `ssh/`, because the image
needs `frontend/src/terminal/` too. That is a `context: .` plus `dockerfile: ssh/Dockerfile`
in the compose service, unlike the other two services.

## Steps

- [x] **1. Pick the shape.** Node with `ssh2`, command loop. Settled 2026-08-02.
- [x] **2. Prove the loop.** Banner, prompt, line editing, ctrl-c and ctrl-d.
- [x] **3. Bind the commands.** `src/api.ts`, `src/actions.ts`, the registry override,
      and the optional-registry argument in `run.ts`.
- [x] **4. ANSI rendering.** Colour by `TERM`, OSC 8 links, wrapping, and column
      alignment recomputed for the text you type.
- [x] **5. Harden and containerise.** `portfolio-ssh` in the compose stack, non-root,
      caps and timeouts, host key on a named volume.
- [ ] **6. Publish the invitation.** Blocked on how the service gets a public
      address, which is undecided. See `EXPOSURE.md`.

Steps 2 to 5 were all built and verified locally with `ssh -p 2222 localhost` against
the compose stack, then against the container itself. Nothing so far needed the Pi.

## Where it stands, 2026-08-02

The service is finished and running. `docker compose up -d portfolio-ssh` gives a real
ssh server on 2222 that serves live content from the backend.

`ssh/scripts/smoke.mjs` drives a genuine ssh session and asserts the output, so this
is not a "looked fine when I tried it" claim. 17 commands pass at 52, 80 and 120
columns, including a check that no line ever exceeds the width the client asked for.
The frontend is unaffected: build, lint, `tsc --noEmit` and all 332 tests pass.

Only step 6 is left, and it is not a code problem.

## What the build taught us that the plan did not predict

- **`help` needed overriding too**, which the three-command table missed. It closes
  over the full registry and tells the visitor to click, so ssh prints its own,
  filtering the shared `ORDER`. That needed `ORDER` exported, one word.
- **Labels are useless over ssh.** The web prints a project's title because the title
  is clickable. Slugs rarely match titles (`portfolio-site` is "This website"), so a
  visitor reading a label has no idea what to type. Command segments now render their
  `run` text, which is the honest ssh meaning: everything underlined is typeable.
- **That broke every column**, because the shared code padded to fit the label. The
  renderer recomputes the column from the run text, so `projects`, `find`, `ls` and
  `grep` all stayed aligned without overriding any of them.
- **One shared string was a lie in both clients' direction.** "click a project to open
  it" became "open a project by name", which is true on the web too.
- **The image is 237MB, not the ~50MB estimated** when the shape was chosen. That is
  `node:22-alpine` plus `openssh-keygen` plus the runtime dependencies. It does not
  change the decision, but the number quoted at the time was wrong.
- **Compiling needed `module: node16`.** The shared code uses extensionless imports,
  which only resolve in a CommonJS context. Neither `frontend/` nor `ssh/` sets
  `"type": "module"`, so both are CommonJS and it works. TypeScript 6 also rejects the
  older `node10` resolution outright.

## Styling, 2026-08-02

Lars asked for it to look like something rather than plain text. It follows
`design.md` rather than inventing a second look.

- **The palette is the site's**, degraded in tiers: truecolor when the client forwards
  `COLORTERM`, the xterm-256 nearest (45) otherwise, basic cyan below that, and plain
  underlines when there is no colour at all. Accent `#22d3ee` for anything typeable,
  a grey for detail, bold accent for headings.
- **The logo is the real one.** `Logo.tsx` is a single monoline path of arcs on a
  100-radius circle, so it was rasterised from that exact path rather than drawn by
  hand: arcs sampled, projected to a character grid, and each cell given the `-`,
  `/`, `|` or `\` that matches the tangent there. `EXPOSURE.md` aside, the script that
  did it is throwaway, but the output is faithful to the mark.
- **ASCII only**, per the visual language rule. No box-drawing glyphs anywhere.
- **Nothing animates.** The site draws the logo in, and that is gated on
  `prefers-reduced-motion`, which cannot be detected over ssh. So the banner is static
  on purpose rather than by omission.
- **The trailing column of every table is muted**, which gives the tables a hierarchy
  the plain version did not have, at no structural cost.

## Leaving the session

Ctrl-C used to clear the line, which is the shell convention and the wrong answer
here. `design.md` says the terminal has to work for someone who has never seen a
shell, and that person presses ctrl-c to get out. So now ctrl-c cancels a command
while one is running and otherwise leaves, `exit` / `quit` / `logout` / `bye` all
work, and the banner says so.

`exit` is handled by the session rather than the registry, because a command cannot
hang up on its own caller, but `help` still lists it. An escape hatch nobody is told
about is not an escape hatch.

## Line editing

Arrow keys work. Up and down walk a 50 entry history, left and right move a real
cursor, and typing inserts where the cursor is rather than only at the end.
Ctrl-a, ctrl-e and ctrl-u are there because they cost nothing once a cursor exists.
Home, End and Delete are parsed too.

Escape sequences arrive a byte at a time and can split across packets, so the parser
holds its state between chunks rather than assuming a whole sequence per read.

Redraw is `\r`, erase line, reprint, then step the cursor back. That is correct while
the input fits one screen row, which every command here does. A line long enough to
wrap would redraw wrongly, and `MAX_LINE_LENGTH` is 256, so it is reachable by
someone determined. Not worth a full-screen editor for a portfolio.

## Tables in a narrow terminal

Fixed. One row too wide now makes the **whole group** hang its detail underneath, so
a table never shows two row shapes at once. Verified at 46, 52 and 80 columns.

## Still rough

Nothing known. The remaining item is not code: see `EXPOSURE.md`.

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
- **How the service gets a public address.** Answered as far as the repo can answer
  it: not with the current setup, and the reasons are in `EXPOSURE.md` along with the
  three options and what the Pi actually runs. The decision itself is Lars's and is
  deliberately deferred. It blocks step 6 and nothing else.
- `larstokkie.nl` does not exist, so the pitch line now says `.com`, which is live.
- What does the banner say? It is the first thing anyone sees and it is the whole
  demo. Worth more than a default.
