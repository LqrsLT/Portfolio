import type { ReactNode } from 'react';

// Claude Code's mascot, one string per row of pixels, each pixel twice as tall as
// it is wide like the block characters it is drawn with there
const MASCOT = [
  '..############..',
  '..##.######.##..',
  '################',
  '..############..',
  '...#.#....#.#...',
];

function Mascot() {
  const width = MASCOT[0].length;
  return (
    <svg
      viewBox={`0 0 ${width} ${MASCOT.length * 2}`}
      className="h-10 w-16 fill-claude"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {MASCOT.flatMap((row, y) =>
        [...row].map((pixel, x) =>
          pixel === '#' ? (
            <rect key={`${x}-${y}`} x={x} y={y * 2} width={1} height={2} />
          ) : null,
        ),
      )}
    </svg>
  );
}

interface ClaudeWelcomeProps {
  // the visitor's last few commands, already clickable
  recent: ReactNode[];
  help: ReactNode;
}

export default function ClaudeWelcome({ recent, help }: ClaudeWelcomeProps) {
  return (
    <div className="relative mt-2 rounded border border-claude px-3 pb-3 pt-4">
      <p className="absolute -top-2 left-3 bg-bg px-1 text-claude">
        Claude Code, Pi edition
      </p>
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <div className="flex min-w-48 flex-1 flex-col items-center gap-2 text-center">
          <p className="font-bold">Welcome back, guest!</p>
          <Mascot />
          <div className="text-stroke/70">
            <p>No model loaded</p>
            <p>Raspberry Pi 5, 8 GB</p>
            <p>~/portfolio</p>
          </div>
        </div>
        <div className="flex min-w-48 flex-1 flex-col gap-1">
          <p className="text-claude">Tips for getting started</p>
          <p>Run {help} to see what works here</p>
          <p className="text-stroke/70">
            Ask anything. The answers were written in advance.
          </p>
          <p className="mt-2 text-claude">Recent activity</p>
          {recent.length > 0 ? (
            recent.map((item, i) => <p key={i}>{item}</p>)
          ) : (
            <p className="text-stroke/70">No recent activity</p>
          )}
        </div>
      </div>
    </div>
  );
}
