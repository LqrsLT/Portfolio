import type { Peer } from '../../wm/world/presence';
import { detailSlugOf, windowMeta } from '../../wm/types';
import { TARGET_ATTR } from '../../state/useThrowGesture';



function name(peer: Peer): string {
  const { holds, heldCount } = peer;
  if (!holds) {
    return 'the desktop';
  }
  const label = detailSlugOf(holds) ?? windowMeta(holds)?.title ?? holds;
  return heldCount > 1 ? `${label} +${heldCount - 1}` : label;
}

// The other windows, as places to drop a project on. This is what makes a throw
// work without real screen coordinates: you say which window you meant.
export default function DropTargets({ peers }: { peers: Peer[] }) {
  return (
    <div className="pointer-events-none fixed right-0 top-1/2 z-40 flex -translate-y-1/2 flex-col gap-2 p-2">
      <p className="text-right font-mono text-xs text-stroke/50">throw to</p>
      {peers.map((peer) => (
        <div
          key={peer.id}
          {...{ [TARGET_ATTR]: peer.id }}
          // hit tested by elementFromPoint, which skips anything unclickable
          className="pointer-events-auto border border-accent/60 bg-bg px-4 py-3 text-right font-mono text-xs text-accent"
        >
          {name(peer)}
        </div>
      ))}
    </div>
  );
}
