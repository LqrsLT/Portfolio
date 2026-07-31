import { useCallback, useRef, useState } from 'react';
import type { Point } from '../wm/types';
import { isThrow, movedEnough, velocity, type Sample } from '../wm/world/throw';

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
}

export function useThrowGesture(
  send: (request: ThrowRequest) => boolean,
  enabled: boolean,
  // the pointer event's own timestamp is read only in jsdom, so the clock comes in
  now: () => number = () => performance.now(),
): ThrowGesture {
  const [flying, setFlying] = useState<Flying | null>(null);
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
          return;
        }

        const at = { x: e.clientX, y: e.clientY };
        const v = velocity(samples.current);
        samples.current = [];

        if (!isThrow(v)) {
          setFlying(null);
          return;
        }

        const thrown = send({ slug, at, velocity: v });
        if (!thrown) {
          setFlying({ slug, title, at, durationMs: MISS_MS, leaving: true });
          finish(MISS_MS);
          return;
        }

        // carry on the way it was going, out past the edge
        const speed = Math.hypot(v.x, v.y);
        const ms = OVERSHOOT_PX / speed;
        setFlying({
          slug,
          title,
          at: {
            x: at.x + (v.x / speed) * OVERSHOOT_PX,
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
    handlersFor,
    justDragged: () => dragged.current,
  };
}
