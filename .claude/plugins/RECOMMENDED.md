# Recommended plugins for this repo

> Plugins are installed interactively via `/plugin install`. They cannot be enabled by
> writing files alone. Run the commands below inside Claude Code.

> **Keep it lean.** Every active plugin baseline-eats your context window. Disable
> what you're not using.

## Already enabled (via settings.json)

From `claude-kit`: `core`, `web` (prettier hooks + typescript LSP), `cpp`
(clang-format hooks + clangd LSP), `frontend-design` (Anthropic's UI design skill —
the important one for the remake), `pr-review-toolkit`, `security-guidance`,
`semgrep`. Plus `superpowers@claude-plugins-official`.

First time here, run `/plugin` to sync the marketplaces.

## Worth installing when relevant

### `github@claude-plugins-official` — GitHub MCP

Read issues, PRs, review comments without copy-pasting. Install once remake PRs
start flowing.

```
/plugin install github@claude-plugins-official
```

### `commit-commands@anthropics-claude-code`

`/commit-commands:commit` and friends with conventional message generation.

```
/plugin install commit-commands@anthropics-claude-code
```

## Skip for this project

- `clangd-lsp` / `typescript-lsp` from the official marketplace — the `cpp` and
  `web` claude-kit plugins already ship these LSPs; doubling them up wastes context.
- `figma`, `vercel`, `firebase`, `supabase`, `notion`, `slack`, `linear` — not part
  of this project's workflow.

## Managing plugins

```
/plugin                                  # interactive manager
/plugin disable <name>@<marketplace>     # temporarily turn off without uninstall
/plugin enable  <name>@<marketplace>
/reload-plugins                          # apply changes without restarting
```

For team-shared plugins, pick **Project** scope so they land in tracked settings.
