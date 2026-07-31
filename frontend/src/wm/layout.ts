import {
  assignSlots,
  framesFor,
  type Frac,
  type Placement,
  type SlotId,
  type Splits,
} from './seams';
import type { Rect, Size, WindowId } from './types';

export const GRID_GAP = 16;

function toRect(frac: Frac, container: Size): Rect {
  const half = GRID_GAP / 2;
  return {
    x: Math.round(frac.x * container.w) + half,
    y: Math.round(frac.y * container.h) + half,
    w: Math.round(frac.w * container.w) - GRID_GAP,
    h: Math.round(frac.h * container.h) - GRID_GAP,
  };
}

export interface TileLayout {
  // where each tiled window sits
  rects: Map<WindowId, Rect>;
  // every slot, including the ones standing empty because their window floats
  slots: Map<SlotId, Rect>;
  occupants: Record<SlotId, WindowId>;
}

export function tileLayout(
  windows: readonly WindowId[],
  tiled: readonly WindowId[],
  container: Size,
  splits: Splits = {},
  placement: Placement = {},
): TileLayout {
  const frames = framesFor(windows, splits);
  const rects = new Map<WindowId, Rect>();
  const slots = new Map<SlotId, Rect>();

  if (!frames) {
    // an unknown set stacks vertically so nothing ever disappears
    const rowFrac = 1 / Math.max(tiled.length, 1);
    tiled.forEach((id, i) => {
      rects.set(
        id,
        toRect({ x: 0, y: i * rowFrac, w: 1, h: rowFrac }, container),
      );
    });
    return { rects, slots, occupants: {} };
  }

  const occupants = assignSlots(windows, tiled, placement);
  for (const [slot, frac] of Object.entries(frames)) {
    const rect = toRect(frac, container);
    slots.set(slot, rect);
    const who = occupants[slot];
    if (who) {
      rects.set(who, rect);
    }
  }
  return { rects, slots, occupants };
}

function centre(rect: Rect): { x: number; y: number } {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

// Which slot a floating window belongs to when it is let back in: the one whose
// middle is closest to its own.
export function nearestSlot(
  slots: Map<SlotId, Rect>,
  rect: Rect,
): SlotId | null {
  const from = centre(rect);
  let best: SlotId | null = null;
  let shortest = Infinity;

  for (const [slot, target] of slots) {
    const to = centre(target);
    const distance = (to.x - from.x) ** 2 + (to.y - from.y) ** 2;
    if (distance < shortest) {
      shortest = distance;
      best = slot;
    }
  }
  return best;
}
