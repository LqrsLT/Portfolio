# .claude/

Project-specific Claude Code configuration. Everything in here (except
`settings.local.json`) is checked in so every machine gets the same setup.

## What lives where

- **`CLAUDE.md`** — auto-loaded into every Claude conversation. Top-level rules and pointers.
- **`agents/`** — specialized subagents (`code-reviewer`).
- **`commands/`** — slash commands for repetitive flows (`/dev`, `/build`, `/db`).
- **`dev/`** — feature notes lifecycle: `proposed/` → `active/` → `closed/`. All tracked.
- **`docs/`** — durable project knowledge (architecture, product, conventions).
- **`hooks/`** — project-local hook scripts. The shared formatting and comment-lint
  hooks ship via the `claude-kit` marketplace.
- **`rules/`** — hard rules Claude must follow when generating code.
- **`marketplaces/`, `plugins/`** — this project consumes the `claude-kit`
  marketplace; see `marketplaces/README.md`.

## Onboarding a new machine

1. Clone repo, open in an editor with Claude Code.
2. Run `/plugin` once so the `claude-kit` marketplace plugins sync.
3. Read `docs/product.md`, `docs/architecture.md`, and `rules/coding-style.md`.

## Updating

If you add a new convention or hit a non-obvious bug, update `docs/known-issues.md` or
the matching `rules/*.md`. Don't let knowledge live only in chat.

## Shared configuration (claude-kit)

Some of this config is not stored in this repo. It comes from the
`claude-kit` marketplace (https://github.com/LarsLT/claude-kit), declared in
`settings.json::extraKnownMarketplaces` and enabled per-plugin in
`settings.json::enabledPlugins`.

| Provided by claude-kit | Stays in this repo |
| --- | --- |
| `core` skills: `stop-slop`, `grill-me`, `ponytail`, `karpathy-guidelines` | `rules/` — this project's hard rules and threat model |
| `web` hooks: `format-web` (prettier), `comment-lint` · skill: `comment-style` (JS/TS) · typescript LSP | `docs/` — this project's knowledge |
| `cpp` hooks: `format-cpp`, `comment-lint` · skill: `comment-style` (C++) · clangd LSP | `dev/` — this project's plans |
| `frontend-design` — Anthropic's UI design skill, re-exported | `agents/` — reviewer tuned to this codebase |
| `pr-review-toolkit`, `security-guidance`, `semgrep` — re-exported pinned | |

Change a shared file in `claude-kit`, then run `/plugin` here to pick it up. Do not
copy shared files back into this repo — that is the drift this setup exists to stop.
