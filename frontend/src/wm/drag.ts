import { windowKind, type Point, type Size, type WindowId } from './types';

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

export function clampToContainer(
  pos: Point,
  size: Size,
  container: Size,
): Point {
  return {
    x: clampAxis(pos.x, container.w - size.w),
    y: clampAxis(pos.y, container.h - size.h),
  };
}

// small enough to tuck away, big enough to still be a terminal
export const MIN_WINDOW: Size = { w: 260, h: 160 };

// what a window spends on itself before any content: borders, title bar, padding
const CHROME_HEIGHT = 59;

// The about window is the mark over the greeting, and it stops shrinking while both
// are still whole. Its width is already enough to keep the greeting on one line.
const LOGO = 80;
const LOGO_GAP = 20;
const GREETING = 36;
export const MIN_ABOUT: Size = {
  w: MIN_WINDOW.w,
  h: LOGO + LOGO_GAP + GREETING + CHROME_HEIGHT,
};

// the smallest a window may be, its own floor where it has one
export function minWindow(id: WindowId): Size {
  return windowKind(id) === 'about' ? MIN_ABOUT : MIN_WINDOW;
}

// The title bar is both the drag handle and the row the buttons live on. Capturing
// the pointer for a drag steals their click, so a press on a button is not a drag.
export function startsDrag(target: EventTarget | null): boolean {
  return !(target instanceof Element) || !target.closest('button');
}

// Where a resize started: the pointer and the size the window had then.
export interface ResizeOrigin {
  pointer: Point;
  size: Size;
}

export function clampSize(
  size: Size,
  container: Size,
  min: Size = MIN_WINDOW,
): Size {
  return {
    w: Math.min(Math.max(size.w, min.w), Math.max(container.w, min.w)),
    h: Math.min(Math.max(size.h, min.h), Math.max(container.h, min.h)),
  };
}

// The grip is the bottom right corner, so the window grows by whatever the pointer
// travelled, and never past the edge it would run into.
export function resizeTo(
  origin: ResizeOrigin,
  pointer: Point,
  pos: Point,
  container: Size,
  min: Size = MIN_WINDOW,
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
    min,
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
