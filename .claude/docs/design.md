# Design — the window-manager portfolio

The site is a fake window manager. One browser tab is a Hyprland-style desktop:
content areas (about, projects, skills, cv) are tiled windows and the terminal is
one more tile, opened when it is wanted.

The map and the second synced browser window were parked on 2026-11-30, see
`dev/proposed/world-map/`. Nothing in this file assumes them.

Approved 2026-07-21, built over four phases and corrected as decisions landed. The
build history lives in `.claude/dev/closed/website-remake/`; this file is what is
true now.

Hybrid layout follows Hyprland's own model: a tiled base with floating exceptions.
The single-tab site stands entirely on its own. Everything multi-window is a
desktop-only enhancement.

## Visual language

- Near-black background (`#0b0b10`), dark-first. No light theme.
- Accent `#22d3ee`, bright cyan, about 10.9:1 on the background. Focus is a border
  glow in the accent, and wm focus and keyboard focus are deliberately the same
  concept with the same indicator.
- Window chrome is drawn in the logo's language: thin monoline strokes, borders
  animate in like the logo's path draw.
- Type: monospace for chrome (bar, titles, terminal), clean sans for content.
  Self-hosted subsets, no font CDN.
- Bar is slim and waybar-like.
- UI strings are plain ASCII. No unicode symbol glyphs, no en or em dashes in source
  literals. Icons come from `lucide-react`, the one approved runtime dependency;
  hand-drawn inline SVG only where lucide has nothing fitting.
- `prefers-reduced-motion` removes the draw-in, the reflow animation, the spatial
  lines and the card flight. Everything appears instantly. This is not optional
  polish; every animation added since has honoured it.

## Windows

One desk: about, projects, skills and cv tiled, terminal closed until the bar opens
it. There are no workspaces.

| window   | mode             | content            | notes                                  |
|----------|------------------|--------------------|----------------------------------------|
| about    | tiled            | `GET /api/about`   | logo draw-in lives here                |
| projects | tiled            | `GET /api/projects`| click a row to open its detail tile    |
| detail   | tiled, transient | from the list      | up to `MAX_PROJECTS` (3) at once       |
| skills   | tiled            | `GET /api/skills`  |                                        |
| cv       | tiled            | `GET /api/cv`      | pdf download button                    |
| terminal | tiled, on demand | commands           | opens from the bar, closable           |

- Opening a detail re-tiles the grid with a FLIP transition. The reflow animation is
  the design's signature move.
- Contact is not a window. It is bar modules plus the terminal's `contact` command.
- Chrome buttons stay sparse, no minimize/maximize cosplay. Close appears on detail
  tiles and on the terminal; the four base tiles are not closable, because the
  curated layout is the point and nobody should be able to strand themselves away
  from the cv.
- **The terminal opens on demand** (2026-08-01, reversing 2026-07-31): it starts
  closed and the bar button opens it, seated by the grid in the first column with a
  free seat and falling through to the next when that one already holds three. It is
  a tile that can float just like about, but unlike about it can also be closed and
  opened again. Nothing reserves it a slot, so about and skills keep the full height
  of their column.
- **Tiles resize by their seams**, not by a corner grip: the gutter between two tiles
  is the drag handle, so neighbours always meet exactly and overlap is impossible. A
  window floated out of the grid is the one that gets a free corner resize. Seam
  handles are visible at rest and keyboard operable as `role="separator"`.

## Mobile, below `md`

The grid becomes stacked full-width cards in the order about, projects, skills, cv.
A detail card opens directly under projects and scrolls into view, so the tap and its
result stay adjacent. The terminal joins the stack as one more card, and only once
the bar button opens it. Windows keep their chrome but nothing drags and nothing
resizes.

## Terminal

Plain words first. The terminal has to work for someone who has never seen a shell,
children included.

- Primary commands are `help`, `about`, `projects`, `cv`, `contact`, `host`.
- Every command name printed in the output is clickable and runs on click, so typing
  is never required.
- Unknown input gets a friendly nudge toward `help`, never a unix error.
- Unix forms are aliases: `ls`, `cat`, `grep`, `neofetch`. No more listed commands
  than that: shell filler like `echo` or `whoami` was tried and taken out again
  (2026-12-01), every listed command has to show some of the site. Tab completes
  command names and their arguments (only on a non-empty line, so the keyboard can
  always tab out), a typo is answered with the listed command it was closest to.
- **The whole input counts, not the first word.** A command says whether it takes
  anything after its name (`takesArgs`). One that does not, given more, is not run
  with the rest dropped: `hello help` answers "did you mean hello or help". In claude
  mode the same input is a question instead.
- **Easter eggs are left out of `help`, `man` and typo hints**, and `help` admits they
  exist. They live in `terminal/eggs.ts`: `sudo`, `rm`, `vim` and `:q`, `cowsay`,
  `fortune`, `sl`, `ping`, `coffee` and friends. `vim` is a mode of its own: only a
  quit gets out, ctrl+c gets vim's own "Type :qa and press <Enter> to exit Vim". The konami code or `do a barrel roll`
  spins the desktop and `do a flip` backflips it, unless motion is turned down.
- **`claude` dresses the terminal as Claude Code** (`terminal/claude.ts`). There is no
  model, a Pi 5 with 8 GB cannot run one, and the copy says so. Real commands run as
  `Terminal(...)` tool calls, `/help`, `/clear`, `/model`, `/cost` and `/exit` answer
  locally, free text gets a canned reply that points at a real command or at `find`.
  ctrl+c clears a typed line, and on an empty one asks for a second press, which
  leaves. Its orange is the `claude` colour token and is used nowhere else. The bullet, the
  elbow and the mascot are CSS and inline SVG, so the ASCII rule holds there too.
- Commands resolve through a registry map. Input is never evaluated.
- **No content is reachable only through the terminal.** Tiles and bar cover
  everything; the terminal is a bonus lens, never a gate.

The terminal earns its place by doing the one thing a grid cannot: searching. `find`
searches project titles, descriptions, languages, skills and the whole cv, and
`projects --lang` filters by language with an alias table so `cpp` and `py` find what
the database calls them.

## Accessibility

- A semantic document sits under the chrome: tiles are `section`s in sane DOM order,
  the bar is `nav`. A screen reader gets a normal portfolio.
- Tab walks windows in logical order and the accent border is the focus indicator.
- Terminal output is an `aria-live="polite"` region and the terminal is skippable.
- Contrast is AA everywhere, measured, with no open item. Quiet text is
  `text-stroke/70` at 8.06:1 on `#0b0b10`. It was raised from `text-stroke/50`
  for readability, not to fix a failure: that measured 4.56:1 and already
  cleared AA.
- No unix knowledge is assumed anywhere in the primary UI. The wm metaphor is
  decorative, never a prerequisite for finding content.

## Errors

Every window owns its fetch lifecycle: skeleton, then content or an in-window error
with retry, aborting on unmount. No blank tiles, ever. The frontend error rules apply
to every call through `api/client.ts`.

## Performance and security posture

- Runtime dependencies: `lucide-react` only. No router. Fonts are self-hosted
  subsets and the logo is inline SVG.
- Same-origin everything, no CDN or third-party requests.
- Terminal input resolves via registry lookup and is never evaluated.
- DB content renders as text; no `dangerouslySetInnerHTML`.
- Endpoints stay read-only `GET`. The first write path would be
  `dev/proposed/admin-console/`, which is why that plan starts with an exposure
  decision rather than a schema.
