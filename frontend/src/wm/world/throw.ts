import type { Point } from '../types';

export interface Sample extends Point {
  t: number;
}

// Far enough that a click is never mistaken for a drag.
export const DRAG_START_PX = 6;

// px per ms. A deliberate flick clears this, nudging a card does not.
export const THROW_SPEED = 0.4;

// Only the tail of the gesture counts. What the pointer did half a second ago is
// not where it was going when it let go.
const WINDOW_MS = 100;

export function velocity(samples: Sample[]): Point {
  if (samples.length < 2) {
    return { x: 0, y: 0 };
  }

  const last = samples[samples.length - 1];
  const first =
    samples.find((s) => last.t - s.t <= WINDOW_MS) ?? samples[samples.length - 2];
  const dt = last.t - first.t;
  if (dt <= 0) {
    return { x: 0, y: 0 };
  }

  return { x: (last.x - first.x) / dt, y: (last.y - first.y) / dt };
}

export function isThrow(v: Point): boolean {
  return Math.hypot(v.x, v.y) >= THROW_SPEED;
}

export function movedEnough(from: Point, to: Point): boolean {
  return Math.hypot(to.x - from.x, to.y - from.y) >= DRAG_START_PX;
}
