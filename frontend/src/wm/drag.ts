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

// small enough to tuck away, big enough to still be a terminal
export const MIN_WINDOW: Size = { w: 260, h: 160 };

// Where a resize started: the pointer and the size the window had then.
export interface ResizeOrigin {
  pointer: Point;
  size: Size;
}

export function clampSize(size: Size, container: Size): Size {
  return {
    w: Math.min(Math.max(size.w, MIN_WINDOW.w), Math.max(container.w, MIN_WINDOW.w)),
    h: Math.min(Math.max(size.h, MIN_WINDOW.h), Math.max(container.h, MIN_WINDOW.h)),
  };
}

// The grip is the bottom right corner, so the window grows by whatever the pointer
// travelled, and never past the edge it would run into.
export function resizeTo(
  origin: ResizeOrigin,
  pointer: Point,
  pos: Point,
  container: Size,
): Size {
  return clampSize(
    {
      w: Math.min(
        origin.size.w + (pointer.x - origin.pointer.x),
        container.w - pos.x,
      ),
      h: Math.min(
        origin.size.h + (pointer.y - origin.pointer.y),
        container.h - pos.y,
      ),
    },
    container,
  );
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
