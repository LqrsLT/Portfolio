import { clampToContainer } from './drag';
import type { Point, Rect, Size, WindowId } from './types';

export const GRID_GAP = 16;

const TERMINAL_MAX_W = 520;
const TERMINAL_MAX_H = 280;

export const BASE_TILES: readonly WindowId[] = ['about', 'projects', 'skills', 'cv'];

interface Frac {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Template {
  tiles: readonly WindowId[];
  slots: Partial<Record<WindowId, Frac>>;
}

const TEMPLATES: readonly Template[] = [
  {
    tiles: BASE_TILES,
    slots: {
      about: { x: 0, y: 0, w: 0.5, h: 0.6 },
      skills: { x: 0, y: 0.6, w: 0.5, h: 0.4 },
      projects: { x: 0.5, y: 0, w: 0.5, h: 0.55 },
      cv: { x: 0.5, y: 0.55, w: 0.5, h: 0.45 },
    },
  },
  {
    tiles: ['about', 'projects', 'skills', 'cv', 'detail'],
    slots: {
      about: { x: 0, y: 0, w: 0.28, h: 0.55 },
      skills: { x: 0, y: 0.55, w: 0.28, h: 0.45 },
      projects: { x: 0.28, y: 0, w: 0.34, h: 1 },
      detail: { x: 0.62, y: 0, w: 0.38, h: 0.6 },
      cv: { x: 0.62, y: 0.6, w: 0.38, h: 0.4 },
    },
  },
];

function sameSet(a: readonly WindowId[], b: readonly WindowId[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

function toRect(frac: Frac, container: Size): Rect {
  const half = GRID_GAP / 2;
  return {
    x: Math.round(frac.x * container.w) + half,
    y: Math.round(frac.y * container.h) + half,
    w: Math.round(frac.w * container.w) - GRID_GAP,
    h: Math.round(frac.h * container.h) - GRID_GAP,
  };
}

// The floating layer is not tiled, so it only needs a size that fits and a place
// to sit before the visitor drags it somewhere else.
export function terminalSize(container: Size): Size {
  return {
    w: Math.min(TERMINAL_MAX_W, container.w - GRID_GAP * 2),
    h: Math.min(TERMINAL_MAX_H, container.h - GRID_GAP * 2),
  };
}

export function terminalDefaultPos(container: Size): Point {
  const size = terminalSize(container);
  // lower left, like the design sketch
  return clampToContainer(
    { x: GRID_GAP, y: container.h - size.h - GRID_GAP },
    size,
    container,
  );
}

export function computeLayout(tiled: readonly WindowId[], container: Size): Map<WindowId, Rect> {
  const rects = new Map<WindowId, Rect>();
  const template = TEMPLATES.find((t) => sameSet(t.tiles, tiled));

  if (template) {
    for (const id of tiled) {
      rects.set(id, toRect(template.slots[id]!, container));
    }
    return rects;
  }

  // unknown combos stack vertically so nothing ever disappears
  const rowFrac = 1 / tiled.length;
  tiled.forEach((id, i) => {
    rects.set(id, toRect({ x: 0, y: i * rowFrac, w: 1, h: rowFrac }, container));
  });
  return rects;
}
