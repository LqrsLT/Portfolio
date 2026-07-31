import { clampSeam, type Seam } from '../../wm/seams';
import type { Size } from '../../wm/types';

// arrow keys move a seam by this much, the mouse is free
const KEY_STEP = 0.02;
const GRIP = 16;

interface SeamsProps {
  seams: readonly Seam[];
  container: Size;
  // the element the fractions are measured against
  containerRef: React.RefObject<HTMLElement | null>;
  onResize: (id: string, at: number) => void;
  // tiles have to stop animating while a seam is being dragged, or they lag the
  // pointer by the length of their transition
  onDragging?: (active: boolean) => void;
}

function percent(value: number): number {
  return Math.round(value * 100);
}

// The gutter between two tiles, made draggable. It sits on top of the gap the grid
// already leaves, so nothing has to move to make room for it.
export default function Seams({
  seams,
  container,
  containerRef,
  onResize,
  onDragging,
}: SeamsProps) {
  const move = (seam: Seam, clientX: number, clientY: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    const raw =
      seam.axis === 'x'
        ? (clientX - rect.left) / container.w
        : (clientY - rect.top) / container.h;
    onResize(seam.id, clampSeam(seam, raw));
  };

  const step = (seam: Seam, by: number) => {
    onResize(seam.id, clampSeam(seam, seam.at + by));
  };

  const onKeyDown = (seam: Seam) => (e: React.KeyboardEvent) => {
    const back = seam.axis === 'x' ? 'ArrowLeft' : 'ArrowUp';
    const forward = seam.axis === 'x' ? 'ArrowRight' : 'ArrowDown';
    if (e.key === back) {
      e.preventDefault();
      step(seam, -KEY_STEP);
    }
    if (e.key === forward) {
      e.preventDefault();
      step(seam, KEY_STEP);
    }
    if (e.key === 'Home') {
      e.preventDefault();
      onResize(seam.id, seam.min);
    }
    if (e.key === 'End') {
      e.preventDefault();
      onResize(seam.id, seam.max);
    }
  };

  return (
    <>
      {seams.map((seam) => {
        const vertical = seam.axis === 'x';
        const style: React.CSSProperties = vertical
          ? {
              left: seam.at * container.w - GRIP / 2,
              top: seam.from * container.h,
              width: GRIP,
              height: (seam.to - seam.from) * container.h,
            }
          : {
              left: seam.from * container.w,
              top: seam.at * container.h - GRIP / 2,
              width: (seam.to - seam.from) * container.w,
              height: GRIP,
            };

        return (
          <div
            key={seam.id}
            role="separator"
            tabIndex={0}
            aria-label={seam.label}
            aria-orientation={vertical ? 'vertical' : 'horizontal'}
            aria-valuenow={percent(seam.at)}
            aria-valuemin={percent(seam.min)}
            aria-valuemax={percent(seam.max)}
            onKeyDown={onKeyDown(seam)}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              onDragging?.(true);
            }}
            onPointerMove={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                move(seam, e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
              onDragging?.(false);
            }}
            style={style}
            className={`absolute z-10 touch-none bg-transparent after:absolute after:bg-accent/0 after:transition-colors after:content-[''] hover:after:bg-accent/40 focus-visible:outline-none focus-visible:after:bg-accent motion-reduce:after:transition-none ${
              vertical
                ? 'cursor-col-resize after:inset-y-0 after:left-1/2 after:w-px'
                : 'cursor-row-resize after:inset-x-0 after:top-1/2 after:h-px'
            }`}
          />
        );
      })}
    </>
  );
}
