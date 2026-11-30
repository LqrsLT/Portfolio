# Hooks

Project-local Claude Code hooks. Currently empty.

Formatting and comment-lint hooks ship via the `claude-kit` marketplace:

- **`web` plugin** — runs prettier (with this repo's `frontend/.prettierrc` and the
  Tailwind class-sorting plugin) plus a comment linter on every JS/JSX/CSS edit.
- **`cpp` plugin** — runs clang-format (this repo's `.clang-format`) plus the
  comment linter on every C/C++ edit.

Edit them in https://github.com/LarsLT/claude-kit, not here.

Put a script in this folder only if it is genuinely specific to this repo. Wire it in
`.claude/settings.json` under the right event matcher, and document it here.

Reference: https://docs.claude.com/en/docs/claude-code/hooks
