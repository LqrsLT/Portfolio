import { useEffect, useState } from 'react';
import FlyingCard from './FlyingCard';
import type { Point } from '../../wm/types';
import type { Toss } from '../../wm/world/toss';

// Where on this window's edge the card comes in, from the fraction the thrower
// measured against its own. Same height on the way in as on the way out.
function entryPoint(toss: Toss, w: number, h: number): Point {
  switch (toss.edge) {
    case 'left':
      return { x: 0, y: toss.at * h };
    case 'right':
      return { x: w, y: toss.at * h };
    case 'top':
      return { x: toss.at * w, y: 0 };
    default:
      return { x: toss.at * w, y: h };
  }
}

// The card arriving. It enters where the throw left the other window and settles
// in the middle, which is where the project it carries is about to appear.
export default function CaughtCard({ toss }: { toss: Toss }) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const [at, setAt] = useState<Point>(() => entryPoint(toss, w, h));

  useEffect(() => {
    const frame = requestAnimationFrame(() => setAt({ x: w / 2, y: h / 2 }));
    return () => cancelAnimationFrame(frame);
  }, [w, h]);

  return <FlyingCard title={toss.slug} at={at} durationMs={toss.flightMs} />;
}
