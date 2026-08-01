import { useCallback, useEffect, useRef, useState } from 'react';
import type { Point } from '../wm/types';
import { isThrow, movedEnough, velocity, type Sample } from '../wm/world/throw';

// A window marks itself droppable with this, and the gesture looks for it under
// the pointer on release.
export const TARGET_ATTR = 'data-toss-target';

// How far past the edge the card carries on before it is gone, so it leaves the
// window rather than stopping at it.
const OVERSHOOT_PX = 320;

// A throw nobody caught fades where it was let go.
const MISS_MS = 200;

export interface Flying {
  slug: string;
  title: string;
  at: Point;
  durationMs: number;
  leaving: boolean;
}

export interface ThrowGesture {
  flying: Flying | null;
  // true from the moment a row starts moving, so the targets can be shown
  dragging: boolean;
  handlersFor: (
    slug: string,
    title: string,
  ) => {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => void;
  };
  // a drag that ended in a throw must not also count as a click on the row
  justDragged: () => boolean;
}

export interface ThrowRequest {
  slug: string;
  at: Point;
  velocity: Point;
  // the window the pointer was let go over, when it was let go over one
  targetId?: string;
}

// Which window the card was dropped on, if any. This is the path that works when
// the browser will not say where its windows are, so there is nothing to aim at.
function targetUnder(x: number, y: number): string | undefined {
  if (typeof document.elementFromPoint !== 'function') {
    return undefined;
  }
  const el = document.elementFromPoint(x, y);
  const target = el?.closest(`[${TARGET_ATTR}]`);
  return target?.getAttribute(TARGET_ATTR) ?? undefined;
}

export function useThrowGesture(
  send: (request: ThrowRequest) => boolean,
  enabled: boolean,
  // the pointer event's own timestamp is read only in jsdom, so the clock comes in
  now: () => number = () => performance.now(),
): ThrowGesture {
  const [flying, setFlying] = useState<Flying | null>(null);
  const [dragging, setDragging] = useState(false);
  const samples = useRef<Sample[]>([]);
  const origin = useRef<Point | null>(null);
  const dragged = useRef(false);
  const clear = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finish = useCallback((after: number) => {
    if (clear.current) {
      clearTimeout(clear.current);
    }
    clear.current = setTimeout(() => setFlying(null), after);
  }, []);

  // a card can still be in flight when the list goes away, and the timer that
  // ends it must not land on a component that is no longer there
  useEffect(
    () => () => {
      if (clear.current) {
        clearTimeout(clear.current);
      }
    },
    [],
  );

  const handlersFor = useCallback(
    (slug: string, title: string) => ({
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        if (!enabled || e.button !== 0) {
          return;
        }
        origin.current = { x: e.clientX, y: e.clientY };
        samples.current = [{ x: e.clientX, y: e.clientY, t: now() }];
        dragged.current = false;
        e.currentTarget.setPointerCapture(e.pointerId);
      },

      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        const from = origin.current;
        if (!from) {
          return;
        }
        const at = { x: e.clientX, y: e.clientY };
        samples.current = [...samples.current, { ...at, t: now() }].slice(-8);
        if (!dragged.current && !movedEnough(from, at)) {
          return;
        }
        dragged.current = true;
        setDragging(true);
        setFlying({ slug, title, at, durationMs: 0, leaving: false });
      },

      onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
        const wasDragging = dragged.current;
        origin.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        if (!wasDragging) {
          setFlying(null);
          setDragging(false);
          return;
        }

        const at = { x: e.clientX, y: e.clientY };
        const v = velocity(samples.current);
        samples.current = [];
        setDragging(false);

        // dropped on a window, or flicked hard enough to have meant it
        const targetId = targetUnder(at.x, at.y);
        if (!targetId && !isThrow(v)) {
          setFlying(null);
          return;
        }

        const thrown = send({ slug, at, velocity: v, targetId });
        if (!thrown) {
          setFlying({ slug, title, at, durationMs: MISS_MS, leaving: true });
          finish(MISS_MS);
          return;
        }

        // carry on the way it was going, or just leave sideways if it was dropped
        const speed = Math.hypot(v.x, v.y) || 1;
        const ms = Math.min(OVERSHOOT_PX / speed, 400);
        setFlying({
          slug,
          title,
          at: {
            x: at.x + (v.x / speed || 1) * OVERSHOOT_PX,
            y: at.y + (v.y / speed) * OVERSHOOT_PX,
          },
          durationMs: ms,
          leaving: true,
        });
        finish(ms);
      },
    }),
    [enabled, finish, now, send],
  );

  return {
    flying,
    dragging,
    handlersFor,
    justDragged: () => dragged.current,
  };
}
