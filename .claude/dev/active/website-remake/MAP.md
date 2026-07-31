# The map — what it is and why

Companion to `DESIGN.md` (the spec) and `PHASE-4-world-map.md` (the build log). Those
say what to build and what got built. This one says what the thing *is*, with pictures,
so the next person to open `wm/world/` knows what they are looking at.

Everything below is drawn from the code on `feat/world-map` as of 2026-07-31.

---

## 1. The idea in one paragraph

A portfolio has to answer one question: what can this person actually do. The normal
answer is a skills list, which is a claim with nothing behind it. The map answers it as
a structure instead — every technology is a node, every project is a node, and an edge
exists only where a real project used that technology. Nothing is asserted; the graph is
built at runtime from the same `/api/projects` payload the projects window renders as
text. Click `C++` and the four projects that prove it light up. Click `ESRead` and its
three technologies do.

Then the second idea, which is the showpiece: the map can leave the tab. Pop it into a
real second browser window, drag it next to the first, and the two stay in sync — pick a
node in one and the other follows, with a dashed line drawn across the physical gap
between the windows. The site is shaped like a window manager, so the map behaves like
a window: it detaches.

---

## 2. What a visitor actually sees

**State A — one tab, workspace 2.** This is the baseline. Everything works here.

```
┌ ● [1][2]  ~ lars                                    mail · gh · 14:32 ┐

 ╔═ map ═══════════════════════════════════ ⇱ ═╗  ┌ two windows ────────┐
 ║        o ESP-IDF                            ║  │ open the map in a   │
 ║       . .  .                                ║  │ second browser      │
 ║      .   .   O ESCam                        ║  │ window and drag     │
 ║   O.....o C++ .                             ║  │ them side by side.  │
 ║  ESRead   .    .                            ║  │ both stay in sync.  │
 ║          .      o LVGL                      ║  │                     │
 ║         O This website                      ║  │ [ ⇱ open in a       │
 ║        .  .                                 ║  │     second window ] │
 ║       o    o React                          ║  │                     │
 ║    Docker                                   ║  │ no second window    │
 ║                                             ║  │ yet                 │
 ╚═════════════════════════════════════════════╝  └─────────────────────┘
```

**State B — two real windows, side by side.** The pop-out button opens
`?pop=map`, a whole page with no bar and no grid. Both windows poll their own
`screenX/screenY` and broadcast it, so each can draw a line to where the other
physically is.

```
   monitor
  ┌──────────────────────────────────────────────────────────────────────┐
  │  ┌ browser window 1 ─────────────┐   ┌ browser window 2 ───────────┐ │
  │  │ ● [1][2] ~ lars               │   │                             │ │
  │  │ ╔═ projects ═══════════════╗  │   │  ╔═ map ══════════════════╗ │ │
  │  │ ║ > ESRead        [selected]║  │   │  ║      o ESP-IDF        ║ │ │
  │  │ ╚═══════════════════════════╝  │   │  ║     .                 ║ │ │
  │  │ ╔═ ESRead ═════════════ x ═╗  │   │  ║  O ESRead             ║ │ │
  │  │ ║ ESP32-S3 reader that     ║  │   │  ║   . .                 ║ │ │
  │  │ ║ plays books one word     ║  │·······  o   o LVGL           ║ │ │
  │  │ ║ at a time.               ║  │   │  ║ C++                   ║ │ │
  │  │ ╚══════════════════════════╝  │   │  ╚═══════════════════════╝ │ │
  │  └───────────────────────────────┘   └─────────────────────────────┘ │
  └──────────────────────────────────────────────────────────────────────┘
            ^ dashed accent line, centre to centre, redrawn every frame
```

Clicking `ESRead` on the map in window 2 opened the detail tile in window 1. The
projects grid re-tiled to make room for it. Neither window knows about the other's
DOM; they agreed on one value, `{kind: 'project', id: 'esread'}`, and each reacted
in its own way.

**State C — mobile.** Pop-out is hidden entirely, and the panel says so:
"the two-window map wants a PC. the map itself works here."

---

## 3. Where the data comes from

No backend work was done for the map. That was a deliberate call (see
`PHASE-4-world-map.md`): `DESIGN.md` had planned a `project_skills` join table, but the
graph does not need it.

```
  db/init.sql                    backend (Crow + libpqxx)        frontend
  ┌──────────────────┐           ┌──────────────────────┐        ┌─────────────────┐
  │ projects         │           │                      │        │ api/client.ts   │
  │   slug, title... ├──────────►│  GET /api/projects   ├───────►│ fetchProjects() │
  │ project_languages│           │  std::expected all   │  JSON  └────────┬────────┘
  │   project_id,name│           │  the way down        │                 │
  └──────────────────┘           └──────────────────────┘                 ▼
                                                                 ┌─────────────────┐
                                                                 │ wm/graph.ts     │
                                                                 │ buildGraph()    │
                                                                 └────────┬────────┘
                                                                          ▼
                                                                 ┌─────────────────┐
                                                                 │ wm/graph.ts     │
                                                                 │ layout()        │
                                                                 └────────┬────────┘
                                                                          ▼
                                                                 ┌─────────────────┐
                                                                 │ mapRender.ts    │
                                                                 │ draw() -> canvas│
                                                                 └─────────────────┘
```

The payload is one the projects window fetches anyway, which is what lets a popped-out
map be self-sufficient: close the window it came from and it keeps working, because it
never depended on it for data.

### Why technologies and not the skills table

The `skills` table has 14 curated rows. `project_languages` has the per-project truth.
They only partly overlap. Matching them strictly would have orphaned Rust, Java, SQL,
Bash/Shell, Linux and Git (skills with no project row) and dropped LVGL, Jetpack
Compose, ESP-NOW, Matter, PostgreSQL, WebAssembly, gRPC and Protobuf (project rows with
no skill). Using the project languages as the nodes gives a graph where every node is
connected to something and nothing is invented.

---

## 4. The graph

`buildGraph(projects)` walks the payload once: a node per project, a node per distinct
language, an edge per project-language pair. It is bipartite by construction — projects
only ever connect to technologies, never to each other.

```
  projects                          technologies
  ─────────                         ────────────
  ESRead ───────────┬───────────────  C++          <- shared by 4 projects
  ESCam ────────────┤
  Volumetric Display┤
  Flux ─────────────┘
  ESRead ───────────┬───────────────  ESP-IDF      <- shared by 3
  ESCam ────────────┤
  Volumetric Display┘
  This website ─────┬───────────────  React
  StringArt ────────┘
  WorldMap ─────────┬───────────────  Python
  copybot ──────────┘
  ESRead ───────────────────────────  LVGL         <- and 11 more single-use nodes
  ...
```

From the current seed data: **9 project nodes, 16 technology nodes, 24 edges.**

Ids are namespaced and slugified, `project:esread` and `tech:cpp`, so they are stable
map keys and safe in a URL. `techId()` exists because `C++` and `Bash/Shell` have to
survive as keys:

```
  "C++"          -> lowercase -> "c++"        -> + becomes p -> "cpp"
  "Bash/Shell"   -> lowercase -> "bash/shell" -> non-alnum   -> "bash-shell"
  "Jetpack Compose"                                          -> "jetpack-compose"
```

A selection carries the slug, never the label, so renaming `C++` to `C++23` in the
database does not break a link someone saved.

---

## 5. The layout

No layout library. `layout(graph, size)` is a hand-rolled force simulation, about 70
lines, and it is a **pure function** — same graph and same box, same positions, every
time. That is what lets a unit test pin it.

### The forces

```
    every pair of nodes pushes apart            edges pull their ends together
    (inverse square, like charges)              (a spring with a rest length)

          o                    o                    o<--------->o
           \                  /                     |  90px     |
            \   REPULSION    /                      |           |
             \  -------->   /                  pull = SPRING * (distance - 90)
              o            o                   too far -> pull in
           push = 24000 / d^2                  too close -> push out
```

Each iteration: sum repulsion over all pairs, add spring force along every edge,
integrate with damping, then clamp inside the padding box.

```
  for step in 0..300:
      f = 0
      for every pair (i,j):        f += repulsion         O(n^2), fine for 25 nodes
      for every edge (a,b):        f += spring
      v = (v + f) * 0.82                                  damping bleeds off energy
      p = clamp(p + v, padding, size - padding)           <-- see section 6
```

### Why it is deterministic

There is no RNG. Nodes start on a golden-angle spiral, which spreads them evenly and,
unlike a circle, has no symmetry for the forces to cancel out against:

```
      start positions, i = 0..n            after 300 iterations
      radius = spread * sqrt((i+1)/n)      the spiral is gone, structure remains
      angle  = i * 2.399963 rad

              6   3                              o     O
           9    1    0                        o    O      o
              7   2   5                          o   O  o
           8    4                             o      o
```

| constant        | value  | what it does                                        |
|-----------------|--------|-----------------------------------------------------|
| `ITERATIONS`    | 300    | fixed count, so it always terminates                |
| `REPULSION`     | 24000  | how hard every node pushes every other              |
| `SPRING`        | 0.05   | edge stiffness                                      |
| `SPRING_LENGTH` | 90     | rest length of an edge, in px                       |
| `DAMPING`       | 0.82   | velocity retained per step, settles the system      |
| `PADDING`       | 48     | keeps nodes and their labels off the window edge    |

It runs once, settles, and stops. There is no animation loop — see section 7.

---

## 6. What it actually draws today, and the problem with it

This is the real output: `buildGraph` + `layout` run against the seed data in a
1000x560 box, rendered to ASCII (`O` project, `o` technology, `.` edge).

```
     o........O........o......o Kotlin            ...o.ESP-IDF..O.ESCam.........o ESP-NOW
                            ........        ......    .        .
                                    ....O.Volumetric Display ..
                                         .              .   .
                                          .              ...
                                           .              ..
                                            .           ..  .
                                             ..        .     .
                                               .      .      .O.ESRead......o LVGL
                                                .   ..   ....
                                                 . . ....
                                                  o.C++
                                                 ..                                               o
                                                 ..                                             ..
                                                . .                                           ..
                                               .  .                                         ..
                                               .  .                                       ..
                                   o.gRPC     .  .                                      ..
                                     ....     .  .                                    ..
                                         ... .   .                                 ..O.StringArt
                                            .... .                            .....      ......
                                            .   .O Flux                 ......                 ...o Go
                                           .     .                 .....
                                          .       .        .....o.React
                       o.Docker.          .    ............
                                .........O.This website
                                       ...         .
                                     .. .           .
                                   ..   .           .
                                 ..     .            .
                               ..      .             .
                             ..        .              .
                           ..         .               o Protobuf
                          o TypeScripto PostgreSQL                           O.WorldMap.o.Python..O
```

Look at the edges of the frame. `ESP-IDF`, `ESCam`, `ESP-NOW`, `Kotlin`, `Matter`,
`ESRead Android`, `Jetpack Compose` are all sitting on exactly `y = 48`. `Go`,
`WebAssembly`, `copybot` are all on exactly `x = 952`. **14 of 25 nodes are pinned flat
against the padding box.**

That is the clamp doing it. `REPULSION = 24000` against a 90px spring is strong enough
that the simulation wants a much bigger box than it has, so nodes fly outward, hit the
wall, and the clamp holds them there for the remaining iterations. The result reads as
nodes glued to a frame rather than a structure that found its own shape, and it hides
the thing the map exists to show: the C++ / ESP-IDF cluster.

Measured on the current data:

| settings                            | nodes pinned to the wall | closest pair |
|-------------------------------------|--------------------------|--------------|
| current (repulsion 24000)           | 14 / 25                  | 66px         |
| repulsion 8000                       | 9 / 25                   | 63px         |
| repulsion 6000 + centring 0.01       | **1 / 25**               | 60px         |
| repulsion 4000 + centring 0.02       | 0 / 25                   | 42px (clumps)|

"Centring" is a weak pull toward the middle, proportional to distance
(`f += (centre - p) * 0.01`), which is the standard fix: it gives the simulation a
reason to stay inside the box instead of needing the clamp as a backstop. At 6000/0.01
the same graph lays out like this:

```
                                           .O ESRead Android
                                         .. .            o Matter
                                       ..   .            .
                                     ..     .           .
                                   o.Kotlin  .          .
                                             .         .
                                             o Jetpack Compose...o ESP-IDF
                                                      O.Volumetric Display
                                                      .        . .
                                 o Docker            .       .  . .....o ESP-NOW
                                  .                 .      .O.ESCam
                                   .        o gRPC  .   ...     .
                                    ..      .      . ...       .
                                      .     .    ..o.C++.......O.ESRead
                                       .   ........               .....
                             o..........O.This website                 ..o LVGL
                                       .  ...  .
                                      .     ...
                                    ..      O Flux
                                   .       .      .o React
                                  .        .       .
                                 o PostgreSQL      .        o WebAssembly
                                          .         .     ..             O copybot
                                         .          .   ..             ..
                                         .          . ..              .
                                        o Protobuf  O.StringArt      .
                                                   .               ..
                                                  .              .o Python
                                                ..             ..
                                               .             ..
                                              o Go         O.WorldMap
```

Same code, three constants different, and now `C++` sits in the middle with `ESRead`,
`ESCam`, `Volumetric Display`, `Flux` and `This website` around it, which is the actual
shape of the work. This is the first thing to fix — see section 12.

---

## 7. The renderer

`mapRender.ts` is deliberately dumb: no state, no timers, one `draw()` that takes a
graph, positions, a size and a selected id, and paints. All of it is in the site's
monoline language — 1px strokes, cyan `#22d3ee` accent, mono labels at 11px.

```
   nothing selected                  "C++" selected
   ───────────────                   ──────────────
   O  project, filled disc r=6       O  lit    (in the neighbourhood, alpha 1.0)
   o  tech, ring r=4                 o  dimmed (alpha 0.15)
   ─  edge, white, alpha 0.2         ═  edge to the selection, accent, alpha 0.8
                                     ·  every other edge, alpha 0.08

        O───o───O                         O═══◉═══O      <- accent, lit
        │   │   │                         ·   ·   ·
        o   O   o                         o   O   o      <- dimmed to 0.15
```

Selecting a node computes `neighbours()` — the node plus everything one edge away — and
everything outside that set drops to 15% opacity. So clicking `C++` does not just
highlight `C++`, it isolates the four projects that prove it and pushes the rest of the
graph back. That is the whole interaction.

`hitTest()` is the click side of the same picture: nearest node within 14px of the
pointer, or `null`, which clears the selection.

### One frame per change

The map does **not** run an animation loop. The layout is settled before it is ever
drawn, so a rAF loop would repaint an identical picture 60 times a second. Instead a
single `requestAnimationFrame` fires when the graph, positions, size or selection
change, and nothing at all happens while `document.hidden`.

The spatial lines are the exception, and for a good reason: window positions change with
no event to listen for, so they have to poll. They are the only continuous rAF loop in
the feature, and they also stop on `document.hidden`.

---

## 8. Selection: one value, two windows

The two-way behaviour in `DESIGN.md` needs exactly one shared value:

```ts
{ kind: 'project' | 'tech', id: string } | null
```

Both windows read it, both can write it, and each decides for itself what to do about
it. `sync.ts` carries it over a `BroadcastChannel` named `wm-sync` with last-write-wins
ordering, and a version counter so the two sides cannot ping-pong forever.

```
  main window                 channel 'wm-sync'                popped map
  ───────────                 ─────────────────                ──────────
       │                                                            │
       │                                       {type:'ask'} ◄───────┤  joins late,
       │◄──────────────────────────────────────────────────         │  asks who is here
       │                                                            │
       ├──── {select, from:'main-a1', version:3, sel:null} ────────►│  gets the state
       │                                                            │
       │                    user clicks the C++ node on the map     │
       │◄─── {select, from:'pop-7f2', version:4, {tech, cpp}} ──────┤
       │                                                            │
       ▼                                                            ▼
   projects window                                            graph dims to
   highlights the 4                                           the C++ cluster
   C++ projects
```

Ordering rule, in full: a message wins if `version > mine`, or if the versions tie and
the sender's random window id sorts higher. The tiebreak matters because two windows can
click at the same moment; without it they could disagree forever.

The counter also drives the late-join case. A window that opens second knows nothing, so
it broadcasts `ask`; anyone with `version > 0` replies with the current value. If nobody
answers, the map is simply unselected, which is the correct starting state anyway.

No `BroadcastChannel` (or an old browser) falls back to `unsupportedSync()` — same
interface, local only. One tab still selects things, it just has nobody to tell.

---

## 9. Presence: who else is on screen

`sync.ts` handles *what* is selected. `presence.ts` handles *who is here and where they
physically are*, which is what the connector lines need.

Every window broadcasts `{id, kind, rect}` on the `wm-world` channel four times a
second, where `rect` is its real screen position. A peer that misses three beats is
dropped.

```
  t=0ms      250       500       750      1000      1250      1500
  ───────────────────────────────────────────────────────────────────►
  main  ▮────────▮────────▮────────▮────────▮────────▮────────▮   heartbeat, 4 Hz
  pop            ▮────────▮────────▮         ✗         ✗         ✗
                 └ join                      └─────────────────┘
                   main answers                 3 missed beats
                   immediately, so                    │
                   the new window                     ▼
                   is not blind for              pruned at ~1500ms,
                   a beat                        listeners told
```

Three details worth knowing:

- **A window that hears an unknown peer announces itself back immediately.** Without
  that, a window that just opened would be invisible for up to 250ms.
- **`seen` is stamped on the *receiver's* clock**, never the sender's. A peer with a
  skewed system clock is never wrongly pruned.
- **`pagehide` sends an explicit `leave`**, so closing a window prunes it at once
  instead of after three beats.

---

## 10. Pop-out

```
  user clicks ⇱ in the map's window chrome
              │
              ▼
  popOut('map')  ──►  window.open('/?pop=map', 'wm-pop-map', 'popup=yes,720x560')
              │
              ├─ returns a Window  ──►  { ok: true }
              └─ returns null      ──►  { ok: false, reason: 'blocked' }
                                          │
                                          ▼
                                   inline text under the button:
                                   "the browser blocked it. allow
                                    popups for this site, then try again."
```

The new page reads `?pop=map` and renders `PopMode`: that window full-bleed, no bar, no
grid, its own `useWorld('pop')`. Validation is strict — `readPopMode()` looks the id up
in the window registry and ignores anything that is not marked `poppable` (only
`terminal` and `map` are), so a hand-edited URL can never render something that does not
stand on its own.

Failure is a returned value, not an exception, because a blocked popup is a normal
thing that the UI has to say out loud rather than a crash.

---

## 11. Degradation tiers

The connector lines need real screen coordinates. Native Wayland browsers do not give
them out — every window reports `screenX = screenY = 0` for privacy. So the feature has
tiers, and the site figures out which one it is on.

```
                    ┌─────────────────────────────┐
                    │ BroadcastChannel supported?  │
                    └──────────┬──────────────────┘
                       no      │      yes
                    ┌──────────┘      └──────────┐
                    ▼                            ▼
                   T2                   ┌────────────────┐
            all multi-window            │ any peers?     │
            UI hidden                   └───┬────────────┘
                                    no      │     yes
                                 ┌──────────┘     └────────┐
                                 ▼                         ▼
                                T2               ┌──────────────────────┐
                          single tab,            │ 4 samples of my own  │
                          map lives in ws2       │ rect, all at (0,0)?  │
                                                 │ (or manual override) │
                                                 └───┬──────────────────┘
                                              yes    │    no
                                          ┌──────────┘    └────────┐
                                          ▼                        ▼
                                         T1                       T0
                                  sync works,              everything on,
                                  no spatial lines         lines drawn
```

| tier | what it means                        | sync | pop-out | lines |
|------|--------------------------------------|------|---------|-------|
| T0   | real coords (X11, XWayland, Win, mac)| yes  | yes     | yes   |
| T1   | bogus coords (native Wayland)        | yes  | yes     | no    |
| T2   | single window, or mobile             | n/a  | mobile hides it | no |

The heuristic checks for **coordinates stuck at the origin** across four samples, which
is the actual native-Wayland signature. `DESIGN.md` had originally phrased it as
"positions never vary while peers move", but that needs two browsers to decide;
origin-stuck can be decided from one window's own samples, which makes it testable.
Anything the heuristic misses is covered by the checkbox in the ws2 panel: "my window
positions are wrong."

Reduced motion is a hard gate on top of all of this: `spatialLinesAllowed()` returns
false under `prefers-reduced-motion` regardless of tier.

### How a line gets drawn

Each window knows its own screen rect and every peer's. The line is drawn in the local
window's own coordinates, so the two ends have to be converted:

```
   screen space                                  window 1's canvas
   ┌──────────────────────────────────┐          ┌────────────────┐
   │  (screenX, screenY)              │          │                │
   │   ┌─── w1 ───┐    ┌─── w2 ───┐   │          │       ×  from = (innerW/2, innerH/2)
   │   │     ×    │    │    ×     │   │   ───►   │        \       │
   │   └──────────┘    └──────────┘   │          │         \      │
   │                                  │          │          \ to = peer centre - my origin
   └──────────────────────────────────┘          └───────────\────┘

   originY = screenY + (outerHeight - innerHeight)   <- browser chrome above the content
```

`outerHeight - innerHeight` is an estimate of the toolbar height, which is close enough
to put a dashed line's endpoint in roughly the right place. It is decoration; it does
not have to be exact.

---

## 12. Accessibility, and why the canvas is not the map

The canvas is `aria-hidden="true"`. It is a picture of the data, not the data.

Beside it sits a plain list of the same 25 nodes, as real `<button>` elements with
`aria-pressed`, in tab order. That list is what a screen reader walks, what a keyboard
user drives, and it writes to exactly the same `sync.set()` the canvas clicks do. The
graph is an enhancement over a working control, never the only way in.

The wider ladder, from `DESIGN.md`: every node in the graph is also plain text in the
projects window, so a visitor who never reaches workspace 2 loses nothing. Nothing on
this site is reachable only through the map.

---

## 13. Where everything lives

```
frontend/src/
├── wm/
│   ├── graph.ts             buildGraph + layout          pure TS   13 tests
│   └── world/                                            no React anywhere in here
│       ├── presence.ts      who is here, where           4 Hz       9 tests
│       ├── sync.ts          the one shared selection                9 tests
│       ├── tiers.ts         T0/T1/T2 detection                     12 tests
│       └── popout.ts        window.open + ?pop= parsing             7 tests
├── state/
│   └── useWorld.ts          the React seam: owns presence + sync + tier,
│                            polls own rect every 250ms, keeps 8 samples
├── windows/
│   ├── Map.tsx              MapWindow: fetch, canvas, the a11y list  7 tests
│   └── mapRender.ts         draw + hitTest + neighbours              8 tests
└── Components/Desktop/
    ├── Desktop.tsx          Workspace2 panel, PopMode, the CTA
    └── SpatialLines.tsx     the full-viewport connector canvas
```

65 tests across the map surface. The world layer is React-free on purpose — a
`BroadcastChannel` protocol tested with a fake channel and fake timers is worth more
than the same logic tangled into a component, and the layout core standing alone is part
of what the portfolio is arguing.

The component is `MapWindow`, not `Map`: naming it `Map` shadowed the global `Map`
inside its own module and forced `global.Map` to get the real one back.

---

## 14. Open items

1. **The layout hits the wall** (section 6). 14 of 25 nodes are clamped to the padding
   box. Lowering `REPULSION` to ~6000 and adding a weak centring force fixes it in
   simulation; it wants a look in a real browser before it is committed, and
   `graph.test.ts` pins positions so those assertions move with it.
2. **Nothing here has been seen in a browser.** Phase 4 was built and tested without
   browser tools. The graph's visual balance, the pop-out flow and the spatial lines
   are covered by unit tests and code review only.
3. **The tier detection wants a real two-window trial on Hyprland**, which is the one
   thing no test in this repo can cover. Native Wayland should land on T1 with sync
   working and no lines; XWayland should land on T0.
4. **Label collision is unhandled.** Labels are drawn at a fixed offset right of each
   node with no overlap check. At 25 nodes in a small window they will collide.
5. **No hover state.** The canvas responds to clicks only; a pointer over a node does
   nothing, which makes the graph feel less alive than it is.
