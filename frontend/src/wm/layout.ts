import { clampToContainer } from './drag';
import type { Rect, Size, WindowId } from './types';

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

// The terminal floats, but it still gets a slot: the tiles give up the bottom of
// the left column so it lands on empty desk instead of covering skills.
const TEMPLATES: readonly Template[] = [
  {
    tiles: BASE_TILES,
    slots: {
      about: { x: 0, y: 0, w: 0.5, h: 0.42 },
      skills: { x: 0, y: 0.42, w: 0.5, h: 0.28 },
      terminal: { x: 0, y: 0.7, w: 0.5, h: 0.3 },
      projects: { x: 0.5, y: 0, w: 0.5, h: 0.55 },
      cv: { x: 0.5, y: 0.55, w: 0.5, h: 0.45 },
    },
  },
  {
    tiles: ['about', 'projects', 'skills', 'cv', 'detail'],
    slots: {
      about: { x: 0, y: 0, w: 0.28, h: 0.4 },
      skills: { x: 0, y: 0.4, w: 0.28, h: 0.3 },
      terminal: { x: 0, y: 0.7, w: 0.28, h: 0.3 },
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

function fallbackSize(container: Size): Size {
  return {
    w: Math.min(TERMINAL_MAX_W, container.w - GRID_GAP * 2),
    h: Math.min(TERMINAL_MAX_H, container.h - GRID_GAP * 2),
  };
}

// Where the terminal sits and how big it is until the visitor drags it. A known
// tile set reserves the room, anything else falls back to the lower left corner.
export function terminalSlot(
  tiled: readonly WindowId[],
  container: Size,
): Rect {
  const frac = TEMPLATES.find((t) => sameSet(t.tiles, tiled))?.slots.terminal;
  if (frac) {
    return toRect(frac, container);
  }

  const size = fallbackSize(container);
  const pos = clampToContainer(
    { x: GRID_GAP, y: container.h - size.h - GRID_GAP },
    size,
    container,
  );
  return { ...pos, ...size };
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
