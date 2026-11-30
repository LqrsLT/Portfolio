# Git — HARD RULES

## G1. Commit your work

Do commit. Don't wait to be asked.

- Keep commits small. One commit = one unit of work.
- When a unit of work is done, commit it.

## G2. Commit message format

- One line. No body.
- Use a Conventional Commits type prefix: `feat: ...`, `fix: ...`, etc.
- No parentheses `()` — type prefix only, no scope. So `feat: ...`, never `feat(navbar): ...`.
- No emojis.
- No `Co-Authored-By` trailer. Never attribute the commit to Claude, anywhere.

## G3. Never push

Never run `git push`. Commits stay local. The user pushes.

## G4. You may open PRs, but never push

You may create pull requests with `gh pr create` (and write the PR body) when work
is ready for review.

This does not loosen G3: you still never push. The human pushes the branch (and any
commits); you open the PR from the already-pushed branch. If the branch isn't on the
remote yet, ask the human to push it, then open the PR.

PR bodies follow the same hygiene as commits (G2): no emojis, no Claude
attribution or "Generated with" footer. Plain description only.

The human reviews and merges. Don't merge PRs yourself.

## G5. Diffs

`git diff` is allowed whenever it's useful or the user asks.

## G6. Branch model

Three tiers with strict content rules:

- **`main`** — Claude/repo setup only (`.claude/`, `.github/`, `.clang-format`,
  root configs) plus released versions of the site. A release arrives by PR from
  `development`. No feature code lands here directly.
- **`development`** — plans only (`.claude/dev/`), plus feature branches that
  arrive by PR. Never commit code directly on `development`.
- **`feat/<slug>` / `fix/<slug>`** — all code. Branch off `development`; name the
  slug after its plan folder (`.claude/dev/active/<slug>`).

Branch done → PR into `development`. Site release → PR from `development` into
`main` (that is what the Pi deploys).

**Never `git merge` into `development` or `main` yourself — not even locally.**
Finished work waits on its branch until the human merges the PR (G4). Switching
branches mid-work is fine when it helps.

## G7. Explain how you addressed each review comment

When a PR change addresses review feedback, say what you changed and why on the PR, per
comment. Don't just push a fix silently. Reply on the specific review comment thread
with a one or two line explanation: what the comment asked, what you changed, and the
reasoning if it isn't obvious. The reviewer should be able to follow the fix without
re-reading the whole diff.

This pairs with G3/G4: you don't push, so the human pushes the fix commit first, then
you post the explanations on the threads.

## G8. React to and resolve review comments left on the PR

When the user leaves review comments on the PR (on GitHub), work through them one by
one. For each comment:

- Implement the change (commit locally, the human pushes per G3), or, if you disagree,
  reply with the reasoning instead of silently ignoring it.
- Reply on the thread explaining what you did (G7).
- Resolve / close the conversation once it's handled, so the open-comment count
  reflects what is actually left to do.

Use the `gh` CLI for replying and resolving. Never merge the PR yourself (G4).
