import { RotateCw } from 'lucide-react';

const BAR_WIDTHS = ['w-3/4', 'w-full', 'w-2/3', 'w-5/6'];

// Each bar sits in a box one body text line tall, so n bars take the room of n
// lines of text and nothing jumps when the text lands.
export function WindowSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div aria-hidden="true" className="flex flex-col text-sm leading-relaxed">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="flex h-[1lh] items-center">
          <div
            className={`h-3 border border-stroke/20 ${BAR_WIDTHS[i % BAR_WIDTHS.length]} animate-pulse motion-reduce:animate-none`}
          />
        </div>
      ))}
    </div>
  );
}

// Placeholder rows with the same box as a list row, for windows that load a list.
export function ListSkeleton({ rows }: { rows: number }) {
  return (
    <ul aria-hidden="true" className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <li
          key={i}
          className="flex items-center border border-stroke/20 px-3 py-2 font-mono text-sm"
        >
          <div className="flex h-[1lh] w-full items-center">
            <div
              className={`h-3 border border-stroke/20 ${BAR_WIDTHS[i % BAR_WIDTHS.length]} animate-pulse motion-reduce:animate-none`}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function WindowError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p className="text-sm text-stroke/80">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 border border-stroke/40 px-3 py-2 font-mono text-xs transition-colors hover:border-accent focus-visible:border-accent motion-reduce:transition-none"
      >
        <RotateCw size={16} strokeWidth={1.5} aria-hidden="true" />
        try again
      </button>
    </div>
  );
}
