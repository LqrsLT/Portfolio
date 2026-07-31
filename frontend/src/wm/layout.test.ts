import { describe, expect, it } from 'vitest';
import {
  BASE_TILES,
  computeLayout,
  GRID_GAP,
  terminalDefaultPos,
  terminalSize,
} from './layout';

// expected rects are hand-derived for this fixed container: fraction * side,
// then inset by GRID_GAP / 2 on each edge, so 484 = 0.5 * 1000 - 16
const CONTAINER = { w: 1000, h: 800 };

describe('computeLayout', () => {
  it('places the base set on the two-column template', () => {
    const rects = computeLayout(BASE_TILES, CONTAINER);
    expect(rects.get('about')).toEqual({ x: 8, y: 8, w: 484, h: 464 });
    expect(rects.get('skills')).toEqual({ x: 8, y: 488, w: 484, h: 304 });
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
    expect(a.get('about')).toEqual({ x: 8, y: 8, w: 484, h: 464 });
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

describe('the floating terminal', () => {
  it('sits in the lower left with a gap around it', () => {
    const size = terminalSize(CONTAINER);
    expect(terminalDefaultPos(CONTAINER)).toEqual({
      x: GRID_GAP,
      y: CONTAINER.h - size.h - GRID_GAP,
    });
  });

  it('shrinks to fit a narrow container', () => {
    expect(terminalSize({ w: 400, h: 300 })).toEqual({ w: 368, h: 268 });
  });

  it('stays inside a container too small for the gap', () => {
    const pos = terminalDefaultPos({ w: 200, h: 100 });
    expect(pos.x).toBeGreaterThanOrEqual(0);
    expect(pos.y).toBeGreaterThanOrEqual(0);
  });
});
