import type { Point, Size } from './types';

// Where a drag started: the pointer position and the window position at that
// moment. Everything else is derived from the pointer's current position.
export interface DragOrigin {
  pointer: Point;
  window: Point;
}

function clampAxis(value: number, span: number): number {
  // a window wider than its container has nowhere to go, so it pins to the edge
  return Math.min(Math.max(value, 0), Math.max(span, 0));
}

export function clampToContainer(pos: Point, size: Size, container: Size): Point {
  return {
    x: clampAxis(pos.x, container.w - size.w),
    y: clampAxis(pos.y, container.h - size.h),
  };
}

export function dragTo(
  origin: DragOrigin,
  pointer: Point,
  size: Size,
  container: Size,
): Point {
  return clampToContainer(
    {
      x: origin.window.x + (pointer.x - origin.pointer.x),
      y: origin.window.y + (pointer.y - origin.pointer.y),
    },
    size,
    container,
  );
}
