import { describe, expect, it } from 'vitest';
import { BASE_TILES, computeLayout, GRID_GAP, terminalSlot } from './layout';
import type { Rect } from './types';

// expected rects are hand-derived for this fixed container: fraction * side,
// then inset by GRID_GAP / 2 on each edge, so 484 = 0.5 * 1000 - 16
const CONTAINER = { w: 1000, h: 800 };

describe('computeLayout', () => {
  it('places the base set on the two-column template', () => {
    const rects = computeLayout(BASE_TILES, CONTAINER);
    expect(rects.get('about')).toEqual({ x: 8, y: 8, w: 484, h: 320 });
    expect(rects.get('skills')).toEqual({ x: 8, y: 344, w: 484, h: 208 });
    expect(rects.get('projects')).toEqual({ x: 508, y: 8, w: 484, h: 424 });
    expect(rects.get('cv')).toEqual({ x: 508, y: 448, w: 484, h: 344 });
  });

  it('uses the three-column template when detail is open', () => {
    const rects = computeLayout([...BASE_TILES, 'detail'], CONTAINER);
    expect(rects.size).toBe(5);
    expect(rects.get('projects')).toEqual({ x: 288, y: 8, w: 324, h: 784 });
    expect(rects.get('detail')).toEqual({ x: 628, y: 8, w: 364, h: 464 });
  });

  it('is order-insensitive when matching templates', () => {
    const a = computeLayout(['cv', 'about', 'projects', 'skills'], CONTAINER);
    expect(a.get('about')).toEqual({ x: 8, y: 8, w: 484, h: 320 });
  });

  it('falls back to an even vertical stack for unknown sets', () => {
    const rects = computeLayout(['about', 'cv'], CONTAINER);
    expect(rects.get('about')).toEqual({ x: 8, y: 8, w: 984, h: 384 });
    expect(rects.get('cv')).toEqual({ x: 8, y: 408, w: 984, h: 384 });
  });

  // guards the templates: a tile set with a slot missing would leave a hole here
  it('gives every tile of a known set its own rect', () => {
    for (const tiles of [BASE_TILES, [...BASE_TILES, 'detail'] as const]) {
      const rects = computeLayout(tiles, CONTAINER);
      expect(rects.size).toBe(tiles.length);
      for (const id of tiles) {
        expect(rects.get(id)).toBeDefined();
      }
    }
  });

  it('keeps a uniform gap between neighbouring rects', () => {
    const rects = computeLayout(BASE_TILES, CONTAINER);
    const about = rects.get('about')!;
    const skills = rects.get('skills')!;
    expect(skills.y - (about.y + about.h)).toBe(GRID_GAP);
  });
});

function overlaps(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
  );
}

describe('the floating terminal', () => {
  it('fills the room the left column gives up for it', () => {
    expect(terminalSlot(BASE_TILES, CONTAINER)).toEqual({
      x: 8,
      y: 568,
      w: 484,
      h: 224,
    });
  });

  it('keeps its room in the narrower column when detail is open', () => {
    const slot = terminalSlot([...BASE_TILES, 'detail'], CONTAINER);
    expect(slot).toEqual({ x: 8, y: 568, w: 264, h: 224 });
  });

  // the whole point of the reserved slot: nothing is hidden on first paint
  it('covers no tile of a known set', () => {
    for (const tiles of [BASE_TILES, [...BASE_TILES, 'detail'] as const]) {
      const slot = terminalSlot(tiles, CONTAINER);
      for (const [id, rect] of computeLayout(tiles, CONTAINER)) {
        expect([id, overlaps(slot, rect)]).toEqual([id, false]);
      }
    }
  });

  it('sits a gap below the tile above it', () => {
    const skills = computeLayout(BASE_TILES, CONTAINER).get('skills')!;
    const slot = terminalSlot(BASE_TILES, CONTAINER);
    expect(slot.y - (skills.y + skills.h)).toBe(GRID_GAP);
  });

  it('falls back to the lower left for a set with no template', () => {
    const slot = terminalSlot(['about', 'cv'], CONTAINER);
    expect(slot).toEqual({ x: GRID_GAP, y: 504, w: 520, h: 280 });
  });

  it('shrinks to fit a container too small for it', () => {
    const slot = terminalSlot(['about', 'cv'], { w: 400, h: 300 });
    expect(slot.w).toBe(368);
    expect(slot.h).toBe(268);
    expect(slot.x).toBeGreaterThanOrEqual(0);
    expect(slot.y).toBeGreaterThanOrEqual(0);
  });
});
