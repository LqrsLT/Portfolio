# The github mark looks bad at 16px

Status: proposed, not started. Written 2026-11-22.

## What's wrong

The github icon in the bar (and on github links in the project windows) renders as a
blurry ring with a smudge in the bottom left instead of a recognisable octocat.

## Why it happens

`frontend/src/Components/Icons/GithubMark.tsx` takes the official github mark, which
is a *filled* shape (a solid disc with the cat cut out), and draws only its outline
with a 1px stroke on a 16 unit grid.

- The outline traces both the outer circle and the cat's silhouette. Near the bottom
  the cat's legs and tail sit less than a pixel from the circle edge, so at 16px the
  two lines merge into one grey blob.
- The tail curl and collar are details of 0.2 to 0.4 units, smaller than a pixel
  at that size, so they antialias into mush.
- Rendering at 32px only helps a little: it still reads as a ring with a knot.

The neighbouring icons (lucide `Mail`, `SquareTerminal`) are outline drawings built
for a 24 grid at stroke 1.5, so they stay crisp and the github mark stands out next
to them.

## Options for the fix

1. **Lucide's old github glyph** (lucide dropped brand icons, ISC licensed): the cat
   alone as an outline, no circle, 24 grid, stroke 1.5. Crisp at 16px and matches the
   other bar icons and the "thin monoline strokes" line in `design.md`. Leaning
   this way.
2. **Official filled mark** (octicons `mark-github`, MIT): fill, no stroke. Crisp and
   the brand-correct shape, but a solid blob among outline icons.

A render comparing the current mark and both options at 16px and 32px was made while
investigating. Redo it with `rsvg-convert` if needed.

## Done when

- The icon is recognisable at 16px in the bar and the project window links.
- `npm run build` and `npm run lint` are green.
