// Bumped when the hints below change, so an old set is forgotten rather than
// leaving someone with a hint they never saw marked as seen.
const KEY = 'wm.hints.v1';

export type HintId = 'throw' | 'shelf' | 'map-across';

export const HINTS: Record<HintId, string> = {
  throw: 'drag a project onto another window to send it there',
  shelf: 'drag more projects onto this window and they stay here',
  'map-across': 'pick a node here and it opens over in window 1',
};

// Storage is not code we wrote: a person can edit it, and an old build can have
// left anything in it. Only known ids survive the trip back.
export function seenHints(): Set<HintId> {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      return new Set();
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set();
    }
    return new Set(parsed.filter((id): id is HintId => id in HINTS));
  } catch {
    return new Set();
  }
}

export function markHintSeen(id: HintId): void {
  try {
    const seen = seenHints();
    seen.add(id);
    window.localStorage.setItem(KEY, JSON.stringify([...seen]));
  } catch {
    // a browser with storage turned off just gets the hint again next time
  }
}
