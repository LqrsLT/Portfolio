import { clampToContainer } from './drag';
import { slotsFor, type Frac, type Splits } from './seams';
import type { Rect, Size, WindowId } from './types';

export const GRID_GAP = 16;

const TERMINAL_MAX_W = 520;
const TERMINAL_MAX_H = 280;

export const BASE_TILES: readonly WindowId[] = ['about', 'projects', 'skills', 'cv'];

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

// Where the terminal sits and how big it is until the visitor moves or resizes it.
// A known tile set reserves the room, anything else falls back to the lower left.
export function terminalSlot(
  tiled: readonly WindowId[],
  container: Size,
  splits: Splits = {},
): Rect {
  const frac = slotsFor(tiled, splits)?.terminal;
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

export function computeLayout(
  tiled: readonly WindowId[],
  container: Size,
  splits: Splits = {},
): Map<WindowId, Rect> {
  const rects = new Map<WindowId, Rect>();
  const slots = slotsFor(tiled, splits);

  if (slots) {
    for (const id of tiled) {
      rects.set(id, toRect(slots[id]!, container));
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
