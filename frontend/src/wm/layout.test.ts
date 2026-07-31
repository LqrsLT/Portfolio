import { describe, expect, it } from 'vitest';
import { GRID_GAP, nearestSlot, tileLayout } from './layout';
import { BASE_WINDOWS } from './seams';
import { detailId, type Rect, type WindowId } from './types';

// expected rects are hand-derived for this fixed container: fraction * side, then
// inset by GRID_GAP / 2 on each edge, so 484 = 0.5 * 1000 - 16
const CONTAINER = { w: 1000, h: 800 };
const ESREAD = detailId('esread');

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  );
}

describe('tileLayout', () => {
  it('places the base set in two columns', () => {
    const { rects } = tileLayout(BASE_WINDOWS, BASE_WINDOWS, CONTAINER);
    expect(rects.get('about')).toEqual({ x: 8, y: 8, w: 484, h: 320 });
    expect(rects.get('skills')).toEqual({ x: 8, y: 344, w: 484, h: 208 });
    expect(rects.get('terminal')).toEqual({ x: 8, y: 568, w: 484, h: 224 });
    expect(rects.get('projects')).toEqual({ x: 508, y: 8, w: 484, h: 424 });
    expect(rects.get('cv')).toEqual({ x: 508, y: 448, w: 484, h: 344 });
  });

  it('gives every window a rect and never overlaps two', () => {
    const windows: readonly WindowId[] = [...BASE_WINDOWS, ESREAD];
    const { rects } = tileLayout(windows, windows, CONTAINER);
    expect(rects.size).toBe(windows.length);
    const all = [...rects.values()];
    for (let i = 0; i < all.length; i += 1) {
      for (let j = i + 1; j < all.length; j += 1) {
        expect(overlaps(all[i], all[j])).toBe(false);
      }
    }
  });

  it('keeps a uniform gap between neighbours', () => {
    const { rects } = tileLayout(BASE_WINDOWS, BASE_WINDOWS, CONTAINER);
    const about = rects.get('about')!;
    const skills = rects.get('skills')!;
    expect(skills.y - (about.y + about.h)).toBe(GRID_GAP);
  });

  it('leaves the slot of a floating window standing empty', () => {
    const tiled = BASE_WINDOWS.filter((id) => id !== 'terminal');
    const { rects, slots } = tileLayout(BASE_WINDOWS, tiled, CONTAINER);
    expect(rects.has('terminal')).toBe(false);
    // the room is still there, so putting it back has somewhere to go
    expect(slots.get('l3')).toEqual({ x: 8, y: 568, w: 484, h: 224 });
  });

  it('swaps two windows when the placement says so', () => {
    const { rects } = tileLayout(
      BASE_WINDOWS,
      BASE_WINDOWS,
      CONTAINER,
      {},
      { l3: 'cv', r2: 'terminal' },
    );
    expect(rects.get('cv')).toEqual({ x: 8, y: 568, w: 484, h: 224 });
    expect(rects.get('terminal')).toEqual({ x: 508, y: 448, w: 484, h: 344 });
  });
});

describe('nearestSlot', () => {
  const { slots } = tileLayout(BASE_WINDOWS, BASE_WINDOWS, CONTAINER);

  it('finds the slot a window was dropped on top of', () => {
    expect(nearestSlot(slots, { x: 8, y: 8, w: 484, h: 320 })).toBe('l1');
    expect(nearestSlot(slots, { x: 508, y: 448, w: 484, h: 344 })).toBe('r2');
  });

  it('picks the closest one for a window dropped between slots', () => {
    // just below the middle of the left column, so nearer the bottom slot
    expect(nearestSlot(slots, { x: 20, y: 600, w: 200, h: 120 })).toBe('l3');
  });

  it('is null when there are no slots at all', () => {
    expect(nearestSlot(new Map(), { x: 0, y: 0, w: 10, h: 10 })).toBeNull();
  });
});
