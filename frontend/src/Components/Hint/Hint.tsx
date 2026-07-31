import { X } from 'lucide-react';
import { useState } from 'react';
import { HINTS, markHintSeen, seenHints, type HintId } from '../../state/hints';

interface HintProps {
  id: HintId;
  // false while the thing it describes is impossible, so it never lies
  when: boolean;
}

// A quiet line that shows once and then never again. Dismissing it and acting on
// it both count as having seen it, so it cannot become nagging.
export default function Hint({ id, when }: HintProps) {
  const [done, setDone] = useState(() => seenHints().has(id));

  if (done || !when) {
    return null;
  }

  const dismiss = () => {
    markHintSeen(id);
    setDone(true);
  };

  return (
    <p
      role="note"
      className="flex items-start gap-2 border border-dashed border-accent/40 px-3 py-2 font-mono text-xs text-accent/80"
    >
      <span className="flex-1">{HINTS[id]}</span>
      <button
        type="button"
        onClick={dismiss}
        aria-label="dismiss this tip"
        className="shrink-0 text-accent/60 hover:text-accent focus-visible:text-accent"
      >
        <X size={14} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </p>
  );
}
