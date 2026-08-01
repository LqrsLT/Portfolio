import {
  frames,
  GRID_GAP,
  type Columns,
  type Frac,
  type Weights,
} from './grid';
import type { Rect, Size, WindowId } from './types';

function toRect(frac: Frac, container: Size): Rect {
  const half = GRID_GAP / 2;
  return {
    x: Math.round(frac.x * container.w) + half,
    y: Math.round(frac.y * container.h) + half,
    w: Math.round(frac.w * container.w) - GRID_GAP,
    h: Math.round(frac.h * container.h) - GRID_GAP,
  };
}

export function tileLayout(
  columns: Columns,
  container: Size,
  columnWeights?: Weights,
  rowWeights?: readonly Weights[],
): Map<WindowId, Rect> {
  const rects = new Map<WindowId, Rect>();
  for (const [id, frac] of frames(
    columns,
    columnWeights,
    rowWeights,
    container,
  )) {
    rects.set(id, toRect(frac, container));
  }
  return rects;
}

// Where a floating window's middle sits, as a fraction of the desktop, which is what
// the grid works in.
export function centreFraction(
  rect: Rect,
  container: Size,
): { x: number; y: number } {
  return {
    x: (rect.x + rect.w / 2) / Math.max(container.w, 1),
    y: (rect.y + rect.h / 2) / Math.max(container.h, 1),
  };
}
