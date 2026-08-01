# Phase 3 - feat/terminal

Branch: `feat/terminal`, cut off `origin/development` at `3bc4552` (phase 2 merged
there already, the local `development` was just stale).
Scope from `DESIGN.md` build phase 3: floating terminal, command core, all commands.

## Global constraints

- The command core is pure TypeScript, React-free and unit-testable. The React
  shell only renders what the core returns.
- Input never gets evaluated. Every command resolves through a registry lookup.
- No content is terminal-only. Every command shows something the tiles or the bar
  already reach.
- Plain words first. `help`, `about`, `projects`, `skills`, `cv`, `contact`, `map`
  are the primary set; `ls`, `cat`, `neofetch` are hidden easter eggs.
- Every command name printed in the terminal is clickable and runs on click, so
  typing is never required.
- Fetches go through `api/client.ts` only, with the same abort discipline as the
  windows.
- ASCII-only source and UI strings. Icons from lucide-react at `size={16}`.
- Ends green: `npm run lint`, `npm run typecheck`, `vitest run`, `npm run build`.
  No backend change is planned, so no CMake build unless that changes.

## Decisions taken while planning (2026-07-31)

- **The command core lives in `src/terminal/`, next to `src/wm/`.** `DESIGN.md`'s
  tree only lists `Components/Terminal/`, but the core has to be importable without
  React to stay unit-testable, which is the same reason `wm/` sits outside
  `Components/`. `Components/Terminal/` keeps the shell.
- **Output is structured, not strings.** A command returns lines made of segments
  (`text`, `command`, `link`), because clickable command names are a requirement and
  parsing them back out of a rendered string would be the wrong direction.
- **Commands act as well as print.** `map` switches to workspace 2, a project name
  in `projects` output opens that detail tile. The core stays pure by taking an
  actions object in its context, so tests pass spies instead of a real reducer.
- **`skills` and `clear` join the primary set.** `DESIGN.md` lists six primary
  commands and does not mention either. `skills` is a tile with no command, which
  breaks the "terminal is a lens on everything" line, and a terminal without `clear`
  is a papercut. Both are cheap.
- **Terminal state moves into the wm reducer** (`terminalOpen`, terminal position),
  because the bar reopens it after a close and the desktop needs its rect.
- **`FOCUS` has to accept the terminal.** Today it rejects any id that is not a
  visible tile; the terminal is floating, so the check becomes "visible tile, or the
  terminal while it is open".
- **Pop-out stays in phase 4.** `DESIGN.md` gives the terminal a pop-out button, but
  `popout.ts` and the whole world layer are phase 4 scope. The terminal ships with
  close only, and phase 4 adds the button when the plumbing exists.
- **The bar's mail address stops being hardcoded** (phase 2 carry-in). `contact`
  needs the address from `/api/about`, so the database wins and the bar reads the
  same value.

## Tasks

### Task 1: Terminal state in the wm

**Files:** `frontend/src/state/wmReducer.ts`, `frontend/src/state/wmReducer.test.ts`.

- `WmState` gains `terminalOpen: boolean` and `terminalPos: {x, y} | null`
  (null meaning "not placed yet", so the desktop can seed a default from its size).
- Actions: `OPEN_TERMINAL`, `CLOSE_TERMINAL`, `MOVE_TERMINAL`.
- Opening focuses the terminal, closing hands focus back to a visible tile.
- `FOCUS` accepts `terminal` while it is open, and still rejects hidden ids.
- Tests for each transition, including focus after close and the rejected focus.

Commit: `feat: track the floating terminal in the wm state`

### Task 2: Drag core

**Files:** add `frontend/src/wm/drag.ts`, `frontend/src/wm/drag.test.ts`.

- Pure helpers: given a drag origin, a pointer delta, the window size and the
  container size, return the next position clamped so the window can never leave the
  desktop.
- No DOM, no listeners. The shell owns the pointer events and calls this.
- Tests for clamping on all four edges and for a container smaller than the window.

Commit: `feat: add the window drag core`

### Task 3: Command core

**Files:** add `frontend/src/terminal/types.ts`, `frontend/src/terminal/registry.ts`,
`frontend/src/terminal/run.ts`, plus tests for the registry and the runner.

- `types.ts`: `Segment` (`text` | `command` | `link`), `Line`, `CommandResult`
  (`lines`, optional `clear`), `CommandContext` (api functions, `AbortSignal`,
  actions), `Command` (`name`, `summary`, `hidden`, `run`).
- `registry.ts`: the command map plus the alias map. Handlers:
  - `help` - lists the primary commands, each one clickable.
  - `about` / `cat about` - intro text from `/api/about`.
  - `projects` / `ls` / `ls projects` - project titles, each clickable to open its
    detail tile.
  - `skills` - skill names from `/api/skills`.
  - `cv` / `cat cv` - profile plus the experience timeline, and a link to the PDF.
  - `contact` - email from `/api/about` and the GitHub link.
  - `map` - switches to workspace 2 and says so.
  - `clear` - empties the scrollback.
  - `neofetch` - ASCII logo next to the site's stack, hidden from `help`.
- `run.ts`: normalize input, split into name and args, resolve through the registry
  (aliases included), run it, and turn a failed fetch into a plain line rather than a
  thrown error. Unknown input nudges toward `help` in plain words, never a unix error.
- Tests: resolution incl. aliases and unknown input, one test per handler against a
  stubbed api, action handlers against spies, and a fetch failure path.

Commit: `feat: add the terminal command core`

### Task 4: Terminal shell

**Files:** add `frontend/src/Components/Terminal/Terminal.tsx` and a test.

- Scrollback of rendered lines, `aria-live="polite"`, an input row, and a welcome
  block printed on open.
- Segments render as text, as a button that runs the command, or as an anchor.
- Enter runs, arrow up and down walk the input history, Escape closes the terminal.
- Focus lands in the input when the terminal opens; the whole thing is skippable by
  keyboard.
- Uses the `Window` chrome so it looks like the tiles, with the header as the drag
  handle on desktop.
- Tests: running a command appends its output, a clickable segment runs on click,
  history recall, and clear.

Commit: `feat: add the terminal window shell`

### Task 5: Wire it into the desktop and the bar

**Files:** `frontend/src/Components/Desktop/Desktop.tsx`,
`frontend/src/Components/Bar/Bar.tsx`.

- Desktop renders the terminal in a floating layer above the ws1 grid, positioned
  from `terminalPos` with a sensible default, dragging via the drag core.
- Mobile: no floating layer. The terminal is collapsed at the bottom of the stack and
  expands on tap, per `DESIGN.md`. Nothing drags.
- Bar gets a terminal toggle so a closed terminal can come back, and reads the mail
  address from `/api/about` instead of the hardcoded string.

Commit: `feat: float the terminal over the desktop and reopen it from the bar`

### Task 6: Visual and motion pass

- Load the `frontend-design` skill first (frontend rule F8) and keep the riced dark
  monoline language: the terminal is chrome, so monospace throughout.
- Draw-in border on open, staggered with the tiles, and nothing animated under
  `prefers-reduced-motion`.
- Check the accent contrast on the prompt and on clickable command segments, and
  confirm both ends of the responsive range.

Commit: `style: finish the terminal visual pass`

### Task 7: Wrap-up

- Full suite fresh: lint, typecheck, tests, build.
- Tick phase 3 in `PLAN.md`, carry the phase 2 leftovers that are still open into a
  phase 4 list.
- Never push. Ask Lars to push, then open the PR into `development`.

## Outcome (2026-07-31)

Tasks 1 to 6 are done and committed on `feat/terminal`. Verification at the end of
the phase: eslint clean, `tsc --noEmit` clean, 85 tests passing, `npm run build`
green, and all four endpoints answering 200 through the vite proxy. No backend
change, so no CMake build was needed.

Decisions made during the work, beyond the planning ones above:

- **`open <slug>` is a real command, hidden from help.** Clickable output segments
  carry a command string rather than a callback, so the click path and the typed
  path are the same code. Listing projects therefore needed something for the names
  to run, and typing `open esread` now works too.
- **Focus follows the wm, not the mount.** The plan had the terminal grab the caret
  when it was reopened, tracked with a ref. The `react-hooks/refs` lint rule forbids
  reading a ref during render, and the reducer already says what is focused, so the
  shell takes a `focusInput` prop fed from `state.focused === 'terminal'`.
- **The mobile terminal is a native `<details>`.** Collapsed by default, expands on
  tap, keyboard and screen readers get it for free. Rebuilding that on top of the
  `Window` chrome would have been more code for less behaviour.
- **The stored terminal position is clamped on every render**, not only while
  dragging. Without it, shrinking the viewport after a drag left the terminal
  parked outside the desktop.
- **The clickable-segment focus ring is a ring, not a colour.** Everything clickable
  in the terminal is already accent-coloured, so a colour change could not double as
  the focus indicator.
- **Contrast fixes:** the echoed command line went from `stroke/50` to `stroke/70`
  and the input placeholder from `stroke/30` to `stroke/50`. The originals sat at or
  below the AA line for 12px text.

Not verified in a browser: there were no browser tools in this session, so the
draw-in timing, the drag feel and the mobile collapse are checked by code and tests
only. Lars should eyeball them.

## Carried in from phase 2

- `frontend/public/cv.pdf` still does not exist. The `cv` command will link to it
  like the window's button does, so it stays a release blocker either way.
- The bar's hardcoded mail address is task 5 here.
- `npm audit`'s 5 dev-time high advisories and the unpinned vcpkg clone in
  `backend/Dockerfile` are untouched by this phase.
