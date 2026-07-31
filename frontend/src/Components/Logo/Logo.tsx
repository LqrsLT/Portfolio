import './Logo.css';

// Lars's monoline mark, aria-hidden because the about heading already names him.
// Strokes draw in one by one like a hand drawing it, pacing ported from the old site.

// len is the stroke's own length in svg units, it only paces the animation

const STROKES = [
  { d: 'M 187 165 Q 227 109 174 31', len: 144 },
  { d: 'M 175 32 Q 105 -29 28 36', len: 163 },
  { d: 'M 29 35 Q -23 104 30 180', len: 157 },
  { d: 'M 29 179 Q 127 141 175 32', len: 213 },
  { d: 'M 175 32 Q 123 61 95 92', len: 100 },
  { d: 'M 65 125 Q 49 145 29 179', len: 65 },
  { d: 'M 29 179 Q 103 238 178 178', len: 164 },
  { d: 'M 175 179 Q 158 137 140 120', len: 69 },
  { d: 'M 120 95 Q 118 92 113 88', len: 10 },
  { d: 'M 97 74 Q 71 54 29 35', len: 79 },
  { d: 'M 29 35 Q 55 90 90 120', len: 105 },
  { d: 'M 116 144 Q 140 163 176 179', len: 70 },
];

// pen speed, so a long stroke takes proportionally longer to draw
const MS_PER_UNIT = 1.9;

// the pen lifts once, halfway through the mark
const PEN_LIFT_MS = 50;
const PEN_LIFT_AFTER = 5;

interface Timing {
  delay: number;
  duration: number;
}

// one stroke at a time, each starts where the previous one finished
function strokeTimings(): Timing[] {
  let elapsed = 0;
  return STROKES.map((stroke, i) => {
    const duration = stroke.len * MS_PER_UNIT;
    const delay = elapsed;
    elapsed += duration;
    if (i === PEN_LIFT_AFTER - 1) {
      elapsed += PEN_LIFT_MS;
    }
    return { delay, duration };
  });
}

const TIMINGS = strokeTimings();

export default function Logo({
  className = 'h-16 w-16',
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 208 212"
      className={`logo-draw ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {STROKES.map((stroke, i) => (
        <path
          key={stroke.d}
          pathLength={1}
          d={stroke.d}
          style={{
            animationDelay: `${TIMINGS[i].delay}ms`,
            animationDuration: `${TIMINGS[i].duration}ms`,
          }}
        />
      ))}
    </svg>
  );
}
