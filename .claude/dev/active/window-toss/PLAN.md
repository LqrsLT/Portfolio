# window-toss — every project can be its own window, and projects move between them

## Why

The map syncs two windows, and Lars likes that clicking a project in `?pop=map` opens
it in the main window (2026-07-31). But the map does not *feel* like two windows that
are one thing. It is the same view rendered twice, and the only evidence they talk is
that something updates over there. That is a link, not an interlock.

The map stays as it is. This is a second mechanic on the same world layer, and it turns
the browser windows into **places**:

1. Every project gets an "open in its own window" button, the way the terminal and the
   map already have one. Pop `ESRead` out and it is a real OS window holding one
   project.
2. Once a window holds a project, you can **drag another project into it**. The card
   leaves the window you are in, crosses the gap, and lands in that one.

```
  main window                        ESRead window          Flux window
 +----------------------+           +---------------+      +---------------+
 | projects             |           | ESRead        |      | Flux          |
 |  ESRead        [->|] |           |               |      |               |
 |  ESCam    .----.     |           | ESP32-S3      |      | clipboard     |
 |  Flux     |card| ----+---------->| reader that   |      | that follows  |
 |  StringArt'----'     |           | plays books   |      | me between    |
 +----------------------+           +---------------+      +---------------+
                ^                            ^
        drag it out of here          it lands here and this window
                                     now holds ESCam instead
```

The proof is the geometry: the card leaves one window at a height and a speed and
enters the other at the *same* height and speed, into a window that is a different
process-level thing on your desktop. Nothing else on a web page does that.

## Approach

- **A project window is just a pop-out.** `?pop=detail:esread`. The window registry
  already mints detail window ids (`detailId(slug)`) and `PopMode` already renders a
  single window full-bleed and fetches its own data. This is mostly flipping detail
  windows to `poppable` and widening `readPopMode` to accept a slug.
- **Presence carries what a window holds.** The heartbeat gains a `holds` field, so
  every window knows there is an `ESRead` window over there. That is what makes a
  throw aimable, and what lets the UI name its targets instead of saying "the other
  window".
- **Handoff is by edge fraction, not coordinates.** A card leaving the right edge at
  42% of the window height enters the target's left edge at 42% of *its* height. This
  needs only an ordering, which every compositor can give us. Real screen coordinates
  are an upgrade, never a requirement — the tier bug on 2026-07-31 proved this machine
  reports a fake `(0, 0)`.
- **Aiming degrades in one step.** With real coordinates you throw in a direction and
  the window that lies that way catches it. Without them, the peers appear as labelled
  drop targets at the edge of the window and you drag onto the one you mean.
- **The world layer stays React-free.** `wm/world/toss.ts` owns the protocol,
  `wm/world/arrange.ts` the aiming. Components subscribe. Same rule the rest of
  `wm/world/` follows.
- **Reduced motion and keyboard get a real path**, not a degraded one: a "send to ..."
  menu on each project that skips the flight and opens it there instantly.
- **No new dependencies.** The flight is a few lines of easing over `requestAnimationFrame`.

### What a window advertises

Presence already broadcasts `{id, kind, rect}` four times a second. One field more:

```ts
{ id: 'pop-7f3c', kind: 'pop', rect: {...}, holds: { window: 'detail:esread' } }
```

That is enough for every window to render an honest list of the others, by name:

```
  in the main window, while dragging a project
 +------------------------------------------------+
 | projects                                       |
 |   ESRead                                       |
 |   ESCam   <- dragging                          |
 |   Flux                                    +----+---------+
 |   StringArt                               | throw to:    |   <- the peers, live
 |                                           | > ESRead     |      from presence
 |                                           | > Flux       |
 +-------------------------------------------+--------------+
```

With real coordinates that strip is unnecessary: the windows are where they look like
they are, and you throw at them.

### What can catch a project, and what it means when it does

A thrown project is not delivered *into* a window, it is offered *to* one. Every window
kind decides for itself what catching one means, which is what keeps the protocol small
and stops this from being a detail-window-only trick.

| catcher              | what it does with a caught project                         |
|----------------------|------------------------------------------------------------|
| a project window     | swaps to it: the window now holds that project             |
| the popped terminal  | runs it, the way `projects esread` would, and prints it    |
| the popped map       | selects that node, lighting its technologies               |
| the main window      | opens its detail tile, which is the flow that exists today |

The terminal is the one that proves the point: the same gesture lands in a completely
different kind of window and reads as native there, because the terminal answers in its
own voice rather than growing a card.

```
 +-- terminal ------------------+
 | $ projects                   |
 | > ESRead                     |
 | > ESCam                      |
 |                              |
 | (a card lands at the left)   |
 |                              |
 | $ projects escam        <--- typed by the catch, not the person
 | ESCam                        |
 | Six ESP32-S3 boards firing   |
 | five cameras at the same     |
 | instant.                     |
 +------------------------------+
```

A window that has no meaning for a project (there is none yet) simply does not advertise
itself as a catcher, and no throw can be aimed at it.

### A popped project does not use a grid slot

The tiled grid holds three columns of three, and at most three project details at once
(`MAX_PROJECTS`). A project living in its own OS window is not in that grid, so it must
not count against either limit:

```
  before                                    after popping ESRead out
 +--------+--------+--------+              +--------+--------+--------+     +---------+
 | about  | proj   | ESRead |              | about  | proj   | ESCam  |     | ESRead  |
 | skills |        | ESCam  |  3 of 3      | skills |        | Flux   |     |         |
 | cv     |        | Flux   |  details     | cv     |        | (free) |     +---------+
 +--------+--------+--------+   full       +--------+--------+--------+
                                            2 of 3, so another one can open
```

So popping a project out is also how you make room, which gives the button a second
reason to exist beyond the throw. The counting lives in one place: the reducer counts
tiles in the grid, and a popped project is simply not one. Closing its window puts the
project back in the grid if there is room, and leaves it closed if there is not, rather
than silently evicting a tile.

### The protocol

One message on the existing `wm-world` channel, sent the moment the card leaves:

```ts
{
  type: 'toss',
  from: 'main-a1b2',
  to: 'pop-7f3c',          // which window catches it, so the others ignore it
  slug: 'escam',
  edge: 'left',            // the edge it enters through, from the catcher's side
  at: 0.42,                // fraction of the catcher's height, 0 top, 1 bottom
  speed: 1.8,              // px per ms, so the catch continues the throw
  flightMs: 180            // time in the gap, 0 under reduced motion
}
```

```
  thrower                                             catcher (the ESRead window)
  -------                                             ---------------------------
  pointer up, velocity over the threshold
       |
       |  card animates to the edge and leaves
       |
       +--- {toss, slug:'escam', edge:'left', at:0.42} --->
       |                                                  |
       |   card is in the gap for flightMs                |  waits flightMs
       |                                                  |
       |                                           card enters at 42% of the
       |                                           left edge, same speed,
       |                                           decelerates into place
       |                                                  |
       |                                           the window now holds ESCam,
       |                                           title updates, border pulses
```

Fire and forget: the catcher may have closed a frame ago, and waiting for a reply would
put a round trip in the middle of an animation that has to feel instant. If nothing
catches it, the card returns.

### Arrangement and aiming

```
                    +---------------------------+
                    | real screen coords? (T0)  |
                    +----+----------------+-----+
                     yes |                | no
                         v                v
            aim: the peer whose      the peers are drop targets
            rect lies in the         at the edge of the window,
            throw direction wins     named by what they hold
                         \                /
                          v              v
                    +---------------------------+
                    | nothing in that direction |
                    | -> the card comes back    |
                    +---------------------------+
```

### Where it plugs in

```
frontend/src/
├── wm/
│   ├── types.ts             +    detail windows become poppable
│   └── world/
│       ├── popout.ts        +    accept ?pop=detail:<slug>
│       ├── presence.ts      +    a window advertises what it holds
│       ├── toss.ts          NEW  the protocol: send, subscribe, flight time
│       └── arrange.ts       NEW  which peer catches a throw
├── state/useWorld.ts        +    expose toss(slug, vector) and onCatch
├── Components/Window/
│   └── FlyingCard.tsx       NEW  the card in flight, fixed position, rAF eased
├── windows/Projects.tsx     +    the pop-out button per row, drag and velocity
└── Components/Desktop/
    └── Desktop.tsx          +    catch, swap what this window holds, pulse the edge
```

### Hints, so anyone finds this at all

None of this is discoverable by looking at it. The hints are part of the feature, not
polish on top, and each one appears once:

| when                                          | where            | text                                 |
|-----------------------------------------------|------------------|--------------------------------------|
| a project window opens for the first time     | in that window   | drag another project to this window  |
| a second window exists and you hover the list | projects window  | drag a project to the ESRead window  |
| the terminal is popped for the first time     | terminal output  | tip: drop a project here to open it  |
| a throw comes back because nothing caught it  | thrower          | nothing over there to catch it       |

```
 +-- ESRead (its own window) ---------+
 | ESRead                             |
 | ESP32-S3 reader that plays books   |
 | one word at a time.                |
 |                                    |
 |  . . . . . . . . . . . . . . . .   |
 |  .  drag another project to    .   |  <- once, dismissible, gone for good
 |  .  this window                .   |
 |  . . . . . . . . . . . . . . . .   |
 +------------------------------------+
```

Seen-state goes in `localStorage` next to the layout, through the same validated
`persist.ts` pattern: a versioned key, every field checked on the way back in, and an
unreadable value treated as "not seen yet" rather than trusted. The terminal hint is a
printed line in its existing welcome voice, not a floating box, because the terminal
already has a way of talking.

## Steps

- [x] **1. A project in its own window.** Done 2026-07-31, `f07dce1`. Detail windows become poppable, `readPopMode`
      accepts `detail:<slug>`, and every project row and detail tile gets the same
      pop-out button the terminal and map have. Stands alone and is worth shipping by
      itself. Commit: `feat: let a project open in its own window`
- [x] **2. Windows say what they hold.** Done 2026-07-31, `352e098`. `holds` on the presence heartbeat, and a peer
      list in the ws2 panel that names the open project windows. Tested with a fake
      channel. Commit: `feat: let a window advertise the project it holds`
- [x] **3. Aiming.** Done 2026-07-31, `9979e1d`. `arrange.ts`: pick the catcher from a throw direction when the
      coordinates are real, otherwise from an explicit target choice. Pure functions,
      fixture peers. Commit: `feat: work out which window catches a throw`
- [x] **4. The toss protocol.** Done 2026-07-31, `d3b36b6`. `toss.ts` over the existing channel: send, subscribe,
      ignore a toss addressed elsewhere, compute `flightMs` from the true gap when there
      is one. Commit: `feat: add the cross-window toss protocol`
- [x] **5. The throw gesture.** Done 2026-07-31, `4cafb1b`. Pointer drag on a project row with velocity sampling.
      Past the threshold toward a real window it is a throw, otherwise it snaps back.
      Pointer events only, no mouse and touch split.
      Commit: `feat: let a project be thrown at another window`
- [x] **6. The flight.** Done 2026-07-31, `8a2a47a`. `FlyingCard` leaves at the pointer's velocity and enters the
      catcher at the matching edge fraction, decelerating into place. The catcher swaps
      to the thrown project and pulses that edge.
      Commit: `feat: fly a thrown project between the windows`
- [~] **7. The paths that are not a flick.** Drop targets landed early, `791b938`,
      because the flick alone did not work on this machine. Still to do: the keyboard
      reachable "send to ..." action and the reduced-motion pass. A "send to ..." action on every project
      row and detail chrome, keyboard reachable, listing the open project windows by
      name. The whole path under `prefers-reduced-motion`: no flight, instant open, no
      pulse. Hidden when there are no peers.
      Commit: `feat: add a keyboard path for sending a project to a window`
- [ ] **8. Other catchers.** The popped terminal runs a caught project as a command and
      prints it; the popped map selects that node. Both are one handler each, since the
      protocol already carries everything they need.
      Commit: `feat: let the terminal and the map catch a thrown project`
- [x] **9. Hints.** Done 2026-07-31, `9f65601`. The four hints above, each shown once, seen-state through the
      existing validated persistence. No hint animates under reduced motion.
      Commit: `feat: hint that projects can be dragged between windows`
- [ ] **10. Failure cases.** No peer, the catcher closes mid-flight, two windows in the
      same direction, a toss for a slug that does not exist, and a window that is thrown
      the project it already holds. Each ends with the card back where it started.
      Commit: `fix: handle a throw with nobody to catch it`
- [ ] **11. Wrap-up.** Lint, typecheck, tests, build. Multi-window trial on Hyprland (T1)
      and one XWayland run for the T0 aiming. Record what the browser said the way
      `MAP.md` section 14 does, since that is where the last four bugs came from.

## Branch

`feat/window-toss`, cut off `feat/world-map` rather than `development`, because step 1
needs `popout.ts`, `PopMode` and the `poppable` flag, and all of that is still sitting
in the open phase 4 PR (#2). It rebases onto `development` once that lands. Same
situation phase 4 had with phase 3.

This plan stays on `development` and is not copied onto the branch, so there is nothing
to conflict when the rebase happens.

## Decisions

- **A project window is a pop-out, not a new concept** (Lars, 2026-07-31). The terminal
  and the map already pop; projects doing the same is the consistent move and reuses
  `PopMode` whole.
- **Edge fraction over screen coordinates.** The tier bug proved this machine reports
  `(0, 0)` forever, so anything that needs true geometry is dead on the developer's own
  desktop. An ordering is enough for the effect to read as physical.
- **Projects as the payload, not a demo ball.** A ball would be clearer about the trick
  and say nothing about the work. A thrown project lands on a detail view that exists.
- **The map is not replaced.** Lars likes it (2026-07-31). `sync.ts` and the map window
  are untouched by this.
- **No acknowledgement in the protocol.** Fire and forget, because the animation cannot
  wait for a round trip and a miss and a closed window should look the same.
- **The catcher interprets the payload** (Lars, 2026-07-31). A project thrown at a
  terminal should not sprout a card in it: the terminal runs it and prints the answer.
  One message, four meanings, and every window kind stays itself.
- **A popped project frees its grid slot** (Lars, 2026-07-31). It is not in the grid, so
  it cannot count against the three-detail limit. This also makes the pop-out button the
  answer to a full grid.
- **Hints are part of the feature.** A gesture nobody finds is a gesture that does not
  exist. Each hint fires once and is remembered, so the site never nags.
- **The flight lives in a fixed-position layer**, not the grid. A card mid-throw is not
  a tiled window and must not re-tile anything on its way out.

## Notes from the work

**Step 1 (2026-07-31).** Popping a project out is `popOut` followed by `CLOSE_DETAIL`,
in that order and only when the window really opened: a blocked popup must not swallow
the tile. That one ordering is the whole of the free-the-slot behaviour, because the
reducer counts `state.details` and a popped project has left it.

`windowMeta` now returns `WmWindow | undefined`. It always could at runtime, since
`FIXED[id]` is a plain object lookup, and `popout.ts` was already written as
`windowMeta(id)?.poppable` against a type that claimed it never failed. Detail windows
made the gap real, so the signature is honest now and the callers handle it.

Slugs reaching `windowMeta` are shape-checked (`isSlug`), because `?pop=detail:<slug>`
means a slug can now arrive from the url bar rather than only from the database. React
escapes it anyway, so this is about not building windows out of junk, not about XSS.

**Step 2 (2026-07-31).** `holds` rides the heartbeat that already runs, so a window
that swaps projects tells everyone within 250ms without a second channel. A peer's claim
about itself is validated through `windowMeta` on the way in, the same gate the url
uses, so a stale message cannot put an unknown window into the ui.

`holds` is deliberately not a dependency of the presence effect. Making it one would
tear the channel down and rejoin on every swap, which would read to the other windows as
a window leaving and a different one arriving. A second small effect announces the
change instead.

**Steps 3 and 4 (2026-07-31).** Aiming is a cone, not a nearest-window search: a
throw picks the closest window within 60 degrees of where it actually went, so a window
sitting behind you never catches a forward flick. Below that it returns nothing and the
caller asks which window was meant.

The throw carries an edge fraction, and `edgeFraction` clamps to 0..1. A flick can leave
the window from a pointer that is already outside it, and an unclamped value would put
the card off the top of the catcher.

**The toss went on its own channel, `wm-toss`, not the shared `wm-world` one this plan
originally specified.** `sync.ts` already set the precedent of one channel per concern,
and mixing would make presence skip past traffic that is none of its business on every
throw. Nothing else changes: same message, same timing.

Nothing about the throw is trusted on arrival. A message is checked field by field
before it reaches a listener, so junk on the channel cannot start a flight.

**Steps 5 and 6 (2026-07-31).** The gesture takes its timestamps from an injected
clock rather than the pointer event's own. `event.timeStamp` is read only in jsdom, so
a velocity built from it cannot be driven by a test, and velocity is the one thing in
the gesture worth testing.

A drag that becomes a throw must not also register as a click on the row, or every
throw would open the project it just sent away. The gesture exposes `justDragged()` and
the row's click handler asks before opening.

The flight is a css transition on `left`/`top`, not a rAF loop: it is one move from A to
B with nothing to recompute in between, and the browser can run it off the main thread.
`durationMs` of 0 is the reduced-motion path and also what a fresh drag uses, so the
card tracks the pointer with no lag.

Two cards exist, one per window. The thrower's carries on past the edge and fades,
the catcher's enters at the matching edge fraction and settles in the middle. Neither
is in the grid, so a card in flight cannot re-tile anything behind it.

A popped project window keeps `held` in state rather than rendering the id it opened
with, which is what lets a throw swap it. It advertises `held` through presence, so the
other windows follow along.

**The throw did not work at all on the machine it was built on (2026-07-31).** Aiming
needs real screen coordinates; this desktop reports a fake `(0, 0)`, so `aim` correctly
returned nothing and every throw died in place. Calling that "expected T1 behaviour" was
wrong: a feature that does nothing on the developer's own desktop is broken.

The fix pulls the useful half of step 7 forward. While a project is being dragged, the
other windows appear as named drop targets down the right edge, and releasing over one
throws to it. No coordinates involved, so it works on every tier. Aiming by direction
still works on T0 and is now the shortcut rather than the only way in.

Dropping also fixed a second thing nobody had noticed: a drag that ends by pausing over
a target has almost no velocity, so it failed the flick threshold. Only a ballistic
flick used to count, which is not how anyone drags something onto a thing.

`document.elementFromPoint` is feature detected, the same way `BroadcastChannel` is.
jsdom has no such method, and neither do some embedded webviews.

**`Desktop.test.tsx` exists now**, rendering the real thing over a fake channel, a fake
observer and a stubbed clock. Four unit-tested layers all passed while the feature did
nothing end to end, which is the same lesson `MAP.md` section 14 records: the tests were
pointed one layer too low.

**The url stopped mirroring the open project (2026-07-31, Lars).** `#esread` was written
back from `currentDetail(state)`, a design from when exactly one project could be open.
Three systems now disagree about what is open: the grid holds up to three, the layout is
restored from storage, and a popped window holds one of its own. A single slug cannot
describe that, and an emptied hash used to close an arbitrary project.

The hash is a way in, not a mirror. `WmProvider` still opens a deep link on first render,
and now the url is cleared once spent. Nothing writes it back.

**The shelf (2026-07-31).** The popped window's url keeps naming the project it opened
with while the contents grow past it, which is correct under the same rule the hash
follows: a url is a way in, not a mirror of what a window ended up holding.

A window whose shelf is emptied says so and stays open, because closing itself would
throw away a window someone had deliberately placed.

**The half drawn window (2026-07-31).** A popped window's border only drew part way.
The shelf put a newly caught project at the front and moved a focused one there too,
which re-inserts its dom node, and a re-inserted node starts its border animation over
from nothing. Phase 4 recorded this same hazard for floating windows and it came back
in a new place. Shelf order is now fixed: projects append, focus is tracked separately,
and nothing moves once it is on the shelf.

The shelf also shares the height of the screen rather than scrolling, and holds at most
`MAX_PROJECTS`, dropping its oldest to make room. Reusing the grid's own constant keeps
one answer to "how many projects at once" instead of two (Lars, 2026-07-31).

**Hints (2026-07-31).** Three, each shown once: how to throw, that a window keeps what
it catches, and that picking a node on the map opens it in window 1. Each only appears
while the thing it describes is actually possible, so it can never suggest something
that would not work. Doing the thing marks it learned, the same as dismissing it, so
nobody is told twice about something they already found.

Wording is literal about which window is which. "opens in the other window" was
ambiguous with two windows on screen (Lars); it now names window 1.

**The Wayland checkbox is gone (2026-07-31, Lars).** It asked the visitor to notice that
their browser reported a fake screen position, understand that this breaks connector
lines but not sync, and tick a box. Nobody can act on that usefully. The automatic
heuristic decides the tier and `manualOverride` went with the checkbox, since nothing
set it any more.

**A window is never offered twice (2026-07-31, Lars).** Every pop-out affordance is now
matched against what the other windows actually hold, per window id, so a project window
being open cannot hide the map's offer and the other way round.

That needed presence to advertise its whole shelf rather than one project and a count:
`held: WindowId[]`. A shelf of three used to report only its first, so "is this project
already open somewhere" could not be answered for the other two. The list is validated
on arrival and capped, since it now sizes a loop in the ui.

**Throwing works both ways now (2026-07-31, Lars).** Only the main window could throw,
so a project could go out to a window and never come back except by closing it. A
project in a popped window is grabbed by its title bar, the way a real window manager
works, and thrown at any other window. `Window` already took a drag handle and already
showed `cursor-grab` for one, so the affordance was there waiting.

Throwing out of a shelf **moves** the project, unlike throwing from the main window's
list, which copies. A list is a list and can hand out as many copies as it likes. A
shelf is somewhere a project was deliberately put, so sending it on should leave.

Resolving a named target moved into `useWorld`, since both windows needed it and were
about to hold two copies of the same peer lookup.

## Open questions

- **Does a closed project window put its project back in the grid?** Not implemented:
  step 1 pops the tile out and leaves it out, and reopening is a click in the projects
  list. Knowing the window closed needs presence, so this is step 2's to take if it is
  worth taking. Proposed then: restore when there is room, do nothing when the grid is
  full, because silently evicting a tile to make space is worse.
- ~~What happens to the project a window already holds?~~ **Settled: it collects them**
  (Lars, 2026-07-31). Replacing was the first build and it read as destructive, since
  every throw silently destroyed the last one. A popped window is a shelf: projects
  stack up in it, the newest on top, each with its own chrome and close button. A
  project thrown twice moves to the front rather than appearing twice. Presence carries
  `heldCount` so the drop target can say `esread +2`.
- ~~Does the thrown project leave the window it came from?~~ **Settled: it depends on
  where it came from** (2026-07-31). Out of the main window's list, no: a list can hand
  out copies. Out of a shelf, yes: a shelf holds things, so sending one on empties its
  slot.
- **Is the flick discoverable?** A real drag out of the browser is not something a page
  can do, so the flick is the honest version, but nobody may find it. The per-row
  pop-out button from step 1 is the discoverable path, and a first-visit hint in the ws2
  panel is the cheap backstop.
- **Mobile.** Probably nothing: one window, no peers, the whole affordance hidden,
  exactly like pop-out today.
- **Three or more windows.** The protocol addresses one catcher so it already works.
  Aiming with real coordinates scales; the no-coordinates target strip needs a scroll
  past four or so.
