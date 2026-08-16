# agent-pipeline — run the backlog as parallel agents, reviewed by agents

## Why

Lars, 2026-08-01:

> how do i set up those online agentic setups, where we have claude agents running
> claude agents to fix bugs [...] i want all the proposed plans to be run at the same
> time, being checked by ai

The current loop is: Lars writes a plan, one Claude executes it, Lars reviews. That
scales to one plan at a time and one reviewer (Lars). The backlog is nine proposed
plans. The ask is to make the fan-out and the first review pass automatic, so Lars
becomes the merge gate rather than the whole pipeline.

This folder is the research result and the setup plan. Nothing here is built yet.

## What the "online agentic setup" actually is

There is no single product called this. It is five layers that stack, and each one
can be adopted on its own. Researched 2026-08-01 against the current Claude Code
docs (v2.1.220 installed locally).

| # | Layer | Where it runs | What it buys | Cost shape |
|---|-------|---------------|--------------|------------|
| 1 | Parallel local sessions (`claude --bg`, agent view, worktrees) | This machine | N plans built at once, isolated checkouts | N x subscription usage |
| 2 | AI self-check before handoff (`/code-review`, Stop hooks) | This machine | Each branch arrives already reviewed once | ~1 extra review per branch |
| 3 | CI agent (`anthropics/claude-code-action@v1`) | GitHub runners | Review + `@claude fix it` on every PR, laptop closed | Metered API tokens + Actions minutes |
| 4 | Routines (cloud sessions on a schedule/webhook/GitHub event) | Anthropic cloud | Nightly triage, PR reaction, no machine needed | Subscription usage + daily run cap |
| 5 | Agent teams / dynamic workflows | This machine | Cross-checked, adversarial review; many agents per task | ~7x tokens of a single session |

The honest summary: layers 1 and 2 are free with what is already installed and give
most of the value. Layer 3 is the one that makes it "online". Layers 4 and 5 are
real but are research-preview features with caps, and layer 5 is expensive.

### Layer 1 — parallel local sessions

`claude --bg "<prompt>"` dispatches a background session. Every background session
moves itself into an isolated git worktree under `.claude/worktrees/` before it
edits anything, so two agents never write the same file. `claude agents` opens one
screen listing every session with its state (working / needs input / completed /
failed); `claude logs <id>` prints output without attaching.

The packaged version of this is the `/batch` skill: it researches the codebase,
splits the work into 5 to 30 units, asks for approval, then runs one worktree-isolated
subagent per unit, each opening its own PR. That fits mechanical repo-wide changes
better than it fits nine hand-written plans, because the plans are already the
decomposition. For this repo the useful form is one background session per plan
folder, not `/batch`.

Ceiling: the docs put practical use at 4-8 concurrent worktrees per developer, and
note that above that the bottleneck is review, not Claude. Ten parallel sessions
consume roughly ten times the usage quota.

### Layer 2 — the work checks itself

`/code-review` runs as a background subagent with its own context window and reports
findings back into the session; `--fix` applies them, `--comment` posts them as
inline PR comments. `/code-review ultra` escalates to the cloud multi-agent review
(claude.ai auth only, billed to usage credits, cannot be launched by Claude itself).

Trusting a prompt to "run the review before you finish" is not enforcement. A `Stop`
hook that fails the session unless `npm run build` and `npm run lint` are green is
enforcement, and it is the same mechanism the formatting hooks already use.

### Layer 3 — the CI agent

`anthropics/claude-code-action@v1` runs Claude Code inside GitHub Actions. Two modes,
auto-detected:

- **Tag mode** — no `prompt`, triggered by `issue_comment` / `pull_request_review_comment`.
  Claude answers `@claude` mentions, implements fixes, pushes to the PR branch.
- **Automation mode** — a `prompt` is supplied, so it runs unattended on any event
  (`pull_request: [opened, synchronize]`, `schedule:`, `workflow_dispatch`).

`claude_args` is a passthrough for CLI flags (`--max-turns`, `--model`,
`--allowedTools`). It can install plugin marketplaces (`plugin_marketplaces` /
`plugins`), so claude-kit's hooks and skills are available inside CI.

Requires: the Claude GitHub App installed on `LarsLT/Portfolio`, and an
`ANTHROPIC_API_KEY` repo secret. That key bills the Console API per token, which is
**separate from the Claude Code subscription**. There is no way to spend a Pro/Max
subscription from a GitHub runner.

Anthropic's managed **Code Review** product (the fleet of specialised agents that
posts severity-tagged inline comments, tuned by a repo-root `REVIEW.md`) is a
different thing and is **Team/Enterprise only**, at $15-25 per review. On an
individual plan the Actions route above is the substitute.

### Layer 4 — routines

A routine is a saved prompt + repo + environment that Anthropic runs in its own
cloud, triggered by schedule (minimum interval **one hour**), by an authenticated
`POST` to a per-routine `/fire` endpoint, or by GitHub events (`pull_request.*`,
`release.*`, with filters on author / label / branch / draft / merged). Created at
claude.ai/code/routines or with `/schedule` in the CLI.

Runs are fully autonomous: no permission prompts, no approval mode. Claude pushes to
`claude/`-prefixed branches, which are always accepted; pushes to other branches are
rejected if the branch is protected, has someone else's open PR, or carries commits
by another author. Routines draw down normal subscription usage **and** have a daily
run cap per account (research preview; Pro is the tightest tier).

Requires a claude.ai login. It is unavailable if `ANTHROPIC_API_KEY` is exported in
the shell, and unavailable on Bedrock/Vertex/Foundry auth.

### Layer 5 — agent teams and dynamic workflows

**Agent teams** (`CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`, experimental, off by
default): a lead session spawns teammates that are full Claude Code instances with
their own context, a shared task list with file-locked claiming, and peer-to-peer
messaging. The useful trick is adversarial review — spawn N reviewers with different
lenses and have them try to disprove each other. Teammates are **not** worktree
isolated, so work must be partitioned by file ownership by hand. Cost is roughly 7x
a single session.

**Dynamic workflows** (`ultracode` keyword, or `/effort ultracode`): Claude writes a
JavaScript script that orchestrates subagents, and a runtime executes it in the
background while the session stays free. Intermediate results live in script
variables instead of the context window. Caps: 16 concurrent agents, 1000 agents per
run. Saveable to `.claude/workflows/<name>.js` and rerunnable as `/<name>`. This is
the right shape for "review every changed file, then merge findings into one ranked
list", and for "keep fixing until the check passes".

## Constraints

These are the things that decide what is actually buildable here, in rough order of
how much they hurt.

### C1. "Never push, never merge" collides with autonomy head-on

`.claude/rules/git.md` G3 says Claude never pushes; G6 says never merge into
`development` or `main`. A CI agent and a routine have no human at the keyboard —
if they cannot push a branch, they cannot produce anything but a comment.

This is a decision, not a bug. The workable split:

- The **local CLI agent** keeps G3 exactly as written. Lars pushes.
- A **CI/routine agent** is a different actor with a different identity, and it may
  push to `claude/*` and `feat/*` branches and open PRs, but never to `development`
  or `main`, and never merges.

If this is adopted, G3 must be rewritten to say that, because a rule that every
automated agent quietly violates stops working as a rule.

### C2. Four of the nine plans collide on the same files

"All proposed plans at the same time" is not achievable for 9 of 9:

- `seam-cascade` and `terminal-on-demand` both rewrite `frontend/src/wm/grid.ts`.
  Running them in parallel guarantees a merge conflict in the one file that holds
  the layout invariants.
- `scrollbar-style` and `visual-polish` are both styling passes over the same
  components; not a hard conflict, but two agents will fight over the same Tailwind
  classes.
- `site-assets` is blocked on Lars producing a CV PDF. No agent can unblock it.
- `lighthouse-pass` explicitly depends on `active/release/` reaching the deploy step,
  because a dev-server score is meaningless.

### C3. The repo is private and the backend build is slow

`build.yml` builds the backend docker image with vcpkg compiling inside it. On a
private repo, Actions minutes are metered. Firing that for every branch of a nine-way
fan-out, plus a Claude review job per PR, is the single biggest recurring cost in
this design and it is GitHub's bill, not Anthropic's.

### C4. Plan tier gates two of the five layers

Managed Code Review is Team/Enterprise. Routine daily caps scale with tier. The
local config does not record a subscription type, so this needs checking with
`/usage` before layer 4 is planned around.

### C5. Review is the bottleneck, not generation

Nine branches produced overnight is nine PRs Lars has to read. The AI review layer
lowers the cost per PR but does not remove the merge decision. Building layer 1
without layer 2 makes things worse, not better.

### C6. Research-preview surface area

Routines, agent view, agent teams and Code Review are all research preview or
experimental. Limits, APIs and defaults move. The `/fire` endpoint ships behind a
dated beta header. Anything built on them should be easy to abandon.

## Approach

Four steps, each independently useful, each stopping at a point where the setup
still works if the next step is never taken.

### Step 1 — wave the backlog (no new tooling)

Split the nine proposed plans into waves that can genuinely run at once, and record
the file ownership per wave so no two agents share a file.

- [ ] **Wave A (4 parallel, no overlap):** `dependency-housekeeping` (backend/Dockerfile,
      lockfiles), `scrollbar-style` (CSS only), `admin-console` (db + backend + a new
      page), `site-over-ssh` (new service, reads the API).
- [ ] **Wave B (2 parallel, after A):** `seam-cascade` first (it is a bug fix in
      `grid.ts`), then `terminal-on-demand` rebased on it. Not concurrent.
- [ ] **Wave C (blocked):** `visual-polish` after `scrollbar-style` lands;
      `lighthouse-pass` after `active/release/` deploys; `site-assets` when Lars
      supplies the PDF.
- [ ] Write the wave assignment into each plan's `PLAN.md` so the dispatching agent
      reads it rather than guessing.

### Step 2 — local fan-out with an enforced self-check

- [ ] Add `.claude/worktrees/` to `.gitignore`.
- [ ] Add `.worktreeinclude` listing `.env` and anything else gitignored that a
      fresh checkout needs, so each worktree can actually build.
- [ ] Add a `Stop` hook in `.claude/settings.json` that runs `npm run build` and
      `npm run lint` for frontend-touching sessions and blocks completion on failure.
      This makes hard rule 8 mechanical instead of aspirational.
- [ ] Write `.claude/commands/fanout.md` — a slash command that takes a wave name,
      reads the matching plan folders, and dispatches one `claude --bg` session per
      plan with a prompt that ends in `/code-review --fix` and a commit.
- [ ] Dry-run on Wave A with two plans before running four.

Monitoring is `claude agents`. Cost check: four concurrent sessions is roughly four
times the usage of working one plan by hand, so run it when the weekly window is
fresh, not on the last day.

### Step 3 — the CI review agent

- [ ] Decide C1 and amend `.claude/rules/git.md`.
- [ ] Create an Anthropic Console API key, add it as the `ANTHROPIC_API_KEY` repo
      secret. Never in the repo, per `.claude/rules/security.md` S1.
- [ ] Install the Claude GitHub App on `LarsLT/Portfolio` (`/install-github-app`).
- [ ] Add `.github/workflows/claude-review.yml`:

```yaml
name: Claude review

on:
  pull_request:
    types: [opened, synchronize]

jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: anthropics/claude-code-action@v1
        with:
          anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}
          prompt: "/code-review --comment"
          claude_args: |
            --max-turns 20
            --model claude-sonnet-5
```

- [ ] Add `.github/workflows/claude-mention.yml` for tag mode, so `@claude fix the
      failing lint` works on a PR without opening a laptop. Gate the job on the
      comment author being the repo owner.
- [ ] Add `concurrency:` groups to both, and to `build.yml`, so a nine-branch push
      does not run nine backend docker builds at once (C3).
- [ ] Add a repo-root `REVIEW.md` pointing the reviewer at `.claude/rules/` and
      capping nit volume. It is read by managed Code Review only, but it also
      documents the review contract in one place.

### Step 4 — unattended, if steps 1-3 hold up

- [ ] Confirm the plan tier with `/usage` (C4).
- [ ] One routine, GitHub-triggered on `pull_request.opened`, filtered to
      `head branch starts with claude/`, that runs the project's own review rules.
      One routine, not a fleet — the daily cap is the budget.
- [ ] Only after that: consider a dynamic workflow for the cross-checked review
      ("review every changed file, adversarially verify, merge into one ranked
      list"), saved to `.claude/workflows/` so it is reviewable and rerunnable.

Agent teams stay off. They are not worktree-isolated (C2 is exactly the failure mode
they have), they cost ~7x, and dynamic workflows cover the useful case with caps.

## Pros and cons

**In favour**

- The decomposition already exists. Nine written plans with a stated Why and steps
  are a far better fan-out input than "split this codebase change into 30 units".
- The verification story is real here: `npm run build`, `npm run lint`, a docker
  backend build, and hard rules an agent can be checked against. Automation is only
  as good as its gate, and this repo has a gate.
- The rules and docs in `.claude/` are exactly what an unattended agent needs and
  most repos lack.
- Every layer degrades gracefully. Turning off the CI agent leaves the repo working.

**Against**

- The bottleneck moves to Lars, and gets heavier. Nine PRs is more review work per
  day than one branch, even with an AI pre-pass.
- Two billing surfaces appear that do not exist today: Console API tokens for CI, and
  GitHub Actions minutes on a private repo with a slow docker build.
- It requires loosening the strictest rule in the repo (C1). That rule exists for a
  reason and the loosening has to be written down precisely or it erodes.
- Half the interesting surface is research preview (C6). Some of this will need
  rebuilding within months.
- The parallelism ceiling is lower than it sounds: 4-8 worktrees, and this backlog
  only has 4 genuinely independent items.

## Decision, 2026-08-01: not being built

Asked and answered the same day this was written. Nothing here gets built for now.

What settled it is that the backlog it was designed to parallelise got cleared by hand
first. Nine plans were dispatched as branches and reviewed by review agents in one
sitting, which is the thing steps 1 and 2 were meant to automate, so the tooling would
have arrived after the work it was for. The four questions below are still the right
questions, and the research above still holds. They are worth re-reading when the next
backlog is big enough to be worth a pipeline rather than a morning.

Two things stay true regardless and are cheap if they are ever wanted on their own:
the `Stop` build-gate hook in step 2, which makes hard rule 8 mechanical instead of
aspirational, and the `concurrency:` groups in step 3, which cap the Actions bill on a
wide fan-out. Neither needs the rest of the plan.

## Decisions needed from Lars

1. **C1** — may a CI/routine agent push `claude/*` branches and open PRs? Without a
   yes, steps 3 and 4 do not exist and the plan stops at step 2.
2. **Plan tier** — Pro, Max, or Team? Decides whether managed Code Review is even an
   option and how many routine runs per day exist.
3. **Console API key** — willing to run a metered API key for CI, separate from the
   subscription? It is the only way to spend from a GitHub runner.
4. **Wave A scope** — four concurrent agents on the first run, or two as a rehearsal?

## Notes

**claude-kit does not need an upgrade for this.** Checked 2026-08-01: the source repo
at `~/Projects/Zelf/claude-kit` is in sync with its remote and carries
`core`, `web`, `cpp`, `python`, `go`, `android`, `esp-idf` and `design` plugins. The
pieces this plan needs are per-repo (`.github/workflows/`, `.claude/agents/`,
`REVIEW.md`, hooks in `.claude/settings.json`) or per-account (GitHub App, API key,
routines). Plugins cannot ship GitHub Actions workflows, and the review agent this
repo needs is bound to this repo's rules. If a reusable piece emerges later it is the
`Stop` build-gate hook, which would belong in the `web` plugin.

The installed marketplace checkout at `~/.claude/plugins/marketplaces/claude-kit` is
one commit behind and missing the `design` plugin. That is unrelated to this plan and
is fixed by refreshing the marketplace.

## Sources

- Run agents in parallel: https://code.claude.com/docs/en/agents
- Agent view: https://code.claude.com/docs/en/agent-view
- Worktrees: https://code.claude.com/docs/en/worktrees
- Agent teams: https://code.claude.com/docs/en/agent-teams
- Dynamic workflows: https://code.claude.com/docs/en/workflows
- GitHub Actions: https://code.claude.com/docs/en/github-actions
- Code Review: https://code.claude.com/docs/en/code-review
- Routines: https://code.claude.com/docs/en/routines
- Headless mode: https://code.claude.com/docs/en/headless
- Costs: https://code.claude.com/docs/en/costs
