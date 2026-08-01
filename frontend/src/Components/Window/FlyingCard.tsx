import type { Point } from '../../wm/types';

interface FlyingCardProps {
  title: string;
  // viewport coordinates of the card's middle
  at: Point;
  // 0 while it follows the pointer, the flight time once it is let go
  durationMs: number;
  // fades as it leaves, so it reads as gone rather than stopped
  leaving?: boolean;
}

// The project between windows. Fixed to the viewport and out of the layout, so a
// card on its way out cannot re-tile the grid behind it.
export default function FlyingCard({
  title,
  at,
  durationMs,
  leaving,
}: FlyingCardProps) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-30 -translate-x-1/2 -translate-y-1/2 border border-accent bg-bg px-3 py-2 font-mono text-sm text-accent"
      style={{
        left: at.x,
        top: at.y,
        opacity: leaving ? 0 : 1,
        transition: durationMs
          ? `left ${durationMs}ms linear, top ${durationMs}ms linear, opacity ${durationMs}ms linear`
          : undefined,
      }}
    >
      {title}
    </div>
  );
}
