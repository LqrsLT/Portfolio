# site-over-ssh — `ssh larstokkie.nl` and get the portfolio in a terminal

## Why

Lars has wanted this since before the remake: it is the one idea that survived every
rewrite of `thoughts.md`. It also fits the site better now than when it was first
written down. The remake already has a terminal with a real command core, and the
content already comes from an API rather than from markup, so a text client is
mostly a second frontend over things that exist.

The pitch is the demo: a recruiter pastes one line into a terminal and the portfolio
is there, no browser.

## Approach

- **Reuse the command core, do not rewrite it.** `frontend/src/terminal/run.ts` and
  `search.ts` are pure functions over the api types with no React and no DOM in them.
  That was a deliberate choice and this is the payoff, if the ssh server can run
  JavaScript.
- **Two plausible shapes:**
  - a Node ssh server that imports the existing command modules and renders their
    output to ANSI. Maximum reuse, a Node runtime on the Pi, and a new dependency for
    the ssh layer.
  - a Go or Rust ssh app with its own rendering, talking to the same C++ API. No
    shared code with the frontend, but no Node on the Pi either, and the frontend
    stays untouched.
- **It talks to the same API.** Whatever the language, content comes from `/api/...`,
  so there is exactly one source of truth and a new project appears in both clients
  at once.
- **A separate container in the compose stack**, its own port, the same way the
  backend and frontend are separated today.

## The security part, which is the whole risk

This is the first thing on the site that accepts inbound connections other than
HTTP, and an ssh port on a home Raspberry Pi is a real target.

- Anonymous auth only. No passwords, no keys, no accounts. Every connection is the
  same anonymous session, so there is nothing to guess.
- Not the machine's own sshd, and not port 22. A separate process on a separate
  port, so a bug in it cannot become shell access to the Pi.
- The session runs one command loop and never touches a shell, a file path or a
  subprocess. There is no escape hatch to harden because there is nothing to escape
  into.
- Rate limit connections, and cap session length and output size.
- Run it as an unprivileged user in its own container, like everything else.

## Steps

- [ ] **1. Pick the shape.** Node with shared code, or a separate binary. This decides
      everything else.
- [ ] **2. Prove the loop**: connect, print a banner, run `about`, disconnect.
- [ ] **3. Port the commands**, or bind them if they are shared.
- [ ] **4. ANSI rendering** that degrades: colour when the terminal says it can, plain
      text when it cannot, and a sane width when the window is narrow.
- [ ] **5. Harden and containerise** per the section above.
- [ ] **6. Publish the invitation.** It is worthless if nobody knows to try it, so the
      bar or the web terminal's welcome should mention it.

## Decisions

- **Anonymous only.** A portfolio has nothing to authenticate and every credential is
  a liability.
- **Same API for both clients.** Two content sources would drift within a month.
- **Deferred on 2026-08-01**, when the rest of the backlog was cleared. It stays in
  `proposed/` rather than being dropped. Three reasons, in order: it is the only item
  that opens an inbound port on the Pi, it needs a new dependency whichever shape wins,
  and step 1 cannot be answered from inside the repo. The last open question below is
  about the house and the ISP, not about code, so no agent can settle it. Revisit once
  the release has actually deployed and the domain question has an answer.

## Open questions

- **Node on the Pi, or a second implementation?** Sharing the command core is
  genuinely attractive and is the reason `run.ts` is pure, but it puts a Node runtime
  on the deploy target for one feature.
- **Does the whole wm translate, or only the content?** A tiled desktop in ANSI is a
  much bigger project than a command loop, and the command loop is already the honest
  version of this site in text.
- Is a domain pointed at the Pi already, and is the ISP letting a second port
  through?
