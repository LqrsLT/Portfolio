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
| `REPULSION`     | 6000   | how hard every node pushes every other              |
| `SPRING`        | 0.05   | edge stiffness                                      |
| `SPRING_LENGTH` | 90     | rest length of an edge, in px                       |
| `DAMPING`       | 0.82   | velocity retained per step, settles the system      |
| `CENTRING`      | 0.01   | weak pull to the middle, so the box is not a wall   |
| `PADDING`       | 48     | keeps nodes and their labels off the window edge    |

It runs once, settles, and stops. There is no animation loop — see section 7.

---

## 6. What it draws, and the wall it used to hit

These are real output: `buildGraph` + `layout` run against the seed data in a
1000x560 box, rendered to ASCII (`O` project, `o` technology, `.` edge).

The first pass, at `REPULSION = 24000` with no centring force, was wrong in a way that
only showed up once it reached a browser:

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

| settings                             | nodes pinned to the wall | closest pair |
|--------------------------------------|--------------------------|--------------|
| the first pass (repulsion 24000)     | 14 / 25                  | 66px         |
| repulsion 8000                       | 9 / 25                   | 63px         |
| **repulsion 6000 + centring 0.01**   | **1 / 25**               | 60px         |
| repulsion 4000 + centring 0.02       | 0 / 25                   | 42px (clumps)|

"Centring" is a weak pull toward the middle, proportional to distance
(`f += (centre - p) * 0.01`). It gives the simulation a reason to stay inside the box
instead of needing the clamp as a backstop. 6000/0.01 is what shipped, and the same
graph now lays out like this:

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

Same code, two constants different and one force added, and now `C++` sits in the
middle with `ESRead`, `ESCam`, `Volumetric Display`, `Flux` and `This website` around
it, which is the actual shape of the work.

The layout tests assert properties, not coordinates: every node inside the box, the same
input laying out the same way twice, connected nodes ending up closer than unconnected
ones. So retuning the constants did not touch a single assertion, which is the point of
testing a layout that way.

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

### Labels have to fight for their space

A label is drawn to the right of its node, which runs it off the canvas for any node
near the right edge. `placeLabel()` measures the text, flips it to the left when the
right side would overflow, and returns `null` when it lands on a label already placed:

```
   node near the right edge          two nodes too close together
   ────────────────────────          ────────────────────────────
   ...........o WebAssembly|         o React
              ^ clipped              o PostgreSQL   <- both drawn, both unreadable

   WebAssembly o...........|         o React
   ^ flipped left                    o             <- second label dropped
```

Order decides who wins: the lit neighbourhood first, then projects, then technologies
(`labelOrder()`). So when a crowd forces a drop, what disappears is never the thing
being looked at.

The legend above the canvas states the grammar in words, because a filled 6px disc and
a 4px ring is not a distinction anyone decodes unaided: `project`, `technology`,
`used in`.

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
is the actual native-Wayland signature. It samples `screenX`/`screenY` raw. That matters:
the rect presence broadcasts has the chrome height folded into its `y`
(`screenY + (outerHeight - innerHeight)`), and feeding *that* to the heuristic was the
phase-4 bug that made the check impossible to trigger. `y` was never 0, so a browser
reporting a fake `(0, 0)` was classified T0 and drew nonsense lines. See section 15. `DESIGN.md` had originally phrased it as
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

## 14. What the first browser run found (2026-07-31)

Phase 4 shipped green: 240 tests, lint, typecheck and build all clean. Then it was
opened in a browser for the first time and **four bugs surfaced within minutes**, none
of which any existing test could have caught. Worth recording, because they share a
shape.

### 1. The graph never drew at all

The canvas was blank. Every node was in the list beside it, so the data was fine.

`useContainerSize` attached its `ResizeObserver` in a `useEffect` with `[]` deps,
reading `ref.current`. But `MapWindow` returns a skeleton while it fetches, so on the
one commit that effect ran, the observed box did not exist yet:

```
  commit 1 (loading)   effect runs -> ref.current is null -> returns, no observer
                                                          -> deps are [], never again
  commit 2 (loaded)    the box mounts, nobody is watching it
                       size stays null -> positions stays empty -> draw() paints nothing
```

Fixed by making it a callback ref, which fires whenever the node mounts, however late.
Callers that need the element itself (`Seams`, for pointer math) get an `element` ref
alongside.

### 2. Clicking a node did nothing

`useWorld` built its `Sync` in a `useMemo` and called `sync.stop()` in the effect
cleanup. `stop()` sets `stopped = true` and closes the channel, permanently. React 18
StrictMode mounts, cleans up, and mounts again:

```
  mount    subscribe(sync)
  cleanup  unsubscribe, sync.stop()   <- the object is now dead
  mount    subscribe(the same dead sync)
           every set() early-returns on stopped
```

So in dev, selection was silently a no-op. Fixed by creating the channel inside the
effect that owns it: a sync stopped by one unmount can never be handed back out.

### 3. The connector lines drew on a machine that has no real coordinates

A short cyan dash appeared at the centre of each window instead of a line reaching the
other one, and the panel claimed `T0`. The tier heuristic looks for coordinates stuck at
`(0, 0)`, but it was fed the presence rect, whose `y` already had the chrome height
added — so `y` was never 0 and the check could never fire.

The stub itself is the giveaway. When both windows believe they are at `(0, 0)`:

```
  to.x = peer.x + peer.w/2 - myOriginX  =  0 + peerW/2 - 0  =  peerW/2
  from.x = myW/2

  the line is (myW - peerW) / 2 long: half the difference in window widths,
  a ~25px stub, in a picture that should have spanned the gap between windows
```

Fixed by sampling `screenX`/`screenY` raw for the heuristic, separate from the rect
presence broadcasts. Native Wayland now lands on T1: sync works, no lines.

### 4. The layout hit the wall

Section 6, confirmed visually: top and bottom rows of nodes glued to the padding box
with their labels colliding, and labels near the right edge clipped mid-word
(`WebAs`, `ESP-N`, `String`).

### The shape they share

All four are seams between pieces that are each individually well tested: a hook and a
component that mount at different times, a lifecycle and an object lifetime, a heuristic
and the value it gets handed, a layout and the box it runs in. The unit tests were not
wrong, they were pointed one layer too low, and everything they asserted still passes.

Each fix landed with a test that fails without it: a canvas that draws after the fetch,
a selection that survives a StrictMode remount, a T1 verdict from a `(0, 0)` browser,
and the label placement rules.

## 15. Still open

1. **Two-window trial after the tier fix.** Native Wayland should now report T1 with no
   lines; XWayland should still be T0 and draw them. The T0 path has not been seen
   working on a machine that reports real coordinates.
2. **No hover state.** The canvas answers clicks only. A pointer over a node does
   nothing, which makes the graph feel less alive than it is.
3. **The side list takes about a third of the window** and competes with the canvas for
   attention. It has to stay reachable, but it does not have to be that loud.
4. **Labels are dropped silently in a crowd.** Better than overlapping, but a node whose
   label lost its space is now an unexplained dot until you click it or find it in the
   list.
