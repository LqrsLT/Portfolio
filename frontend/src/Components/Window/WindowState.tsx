import { RotateCw } from 'lucide-react';

// Placeholder bars in the window's own monoline language, sized like the text
// they stand in for.
export function WindowSkeleton({ lines = 3 }: { lines?: number }) {
  const widths = ['w-3/4', 'w-full', 'w-2/3', 'w-5/6'];
  return (
    <div aria-hidden="true" className="flex flex-col gap-3">
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          className={`h-3 border border-stroke/20 ${widths[i % widths.length]} animate-pulse motion-reduce:animate-none`}
        />
      ))}
    </div>
  );
}

export function WindowError({ message, onRetry }: { message: string; onRetry: () => void }) {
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
