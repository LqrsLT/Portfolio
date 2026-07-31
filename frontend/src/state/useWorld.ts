import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Rect, WindowId } from '../wm/types';
import {
  createPresence,
  type Peer,
  type PeerKind,
  type Presence,
} from '../wm/world/presence';
import { createSync, type Selection, type Sync } from '../wm/world/sync';
import { detectTier, type Tier } from '../wm/world/tiers';

const POLL_MS = 250;
const MAX_SAMPLES = 8;

// What the browser claims about where the window sits, with no chrome offset
// added: that offset would hide the exact zeroes the tier heuristic looks for.
function screenSample(): Rect {
  return {
    x: window.screenX,
    y: window.screenY,
    w: window.innerWidth,
    h: window.innerHeight,
  };
}

function ownRect(): Rect {
  // outerHeight minus innerHeight is the chrome above the content, near enough to
  // put a line's endpoint in the right place
  return {
    x: window.screenX,
    y: window.screenY + (window.outerHeight - window.innerHeight),
    w: window.innerWidth,
    h: window.innerHeight,
  };
}

export interface World {
  supported: boolean;
  peers: Peer[];
  tier: Tier;
  selection: Selection | null;
  select: (selection: Selection | null) => void;
  bogusCoords: boolean;
  setBogusCoords: (value: boolean) => void;
}

export function useWorld(kind: PeerKind, holds: WindowId | null = null): World {
  const id = useMemo(
    () => `${kind}-${Math.random().toString(36).slice(2, 10)}`,
    [kind],
  );
  const [peers, setPeers] = useState<Peer[]>([]);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [samples, setSamples] = useState<Rect[]>([]);
  const [bogusCoords, setBogusCoords] = useState(false);

  // the channel is built inside the effect that owns it: a sync stopped by one
  // unmount can never be handed back out on the next mount
  const sync = useRef<Sync | null>(null);

  const presence = useRef<Presence | null>(null);

  useEffect(() => {
    const channel = createPresence({ id, kind, rect: ownRect(), holds });
    presence.current = channel;
    const off = channel.subscribe(setPeers);

    const poll = setInterval(() => {
      channel.setRect(ownRect());
      setSamples((previous) =>
        [...previous, screenSample()].slice(-MAX_SAMPLES),
      );
    }, POLL_MS);

    return () => {
      clearInterval(poll);
      off();
      channel.stop();
      presence.current = null;
    };
    // holds is not a dependency: the effect below announces a change to it, so
    // that a swapped project does not tear the channel down and rejoin
  }, [id, kind]);

  useEffect(() => {
    presence.current?.setHolds(holds);
  }, [holds]);

  useEffect(() => {
    const channel = createSync({ id });
    sync.current = channel;
    const off = channel.subscribe(setSelection);
    return () => {
      off();
      channel.stop();
      sync.current = null;
    };
  }, [id]);

  const select = useCallback((next: Selection | null) => {
    sync.current?.set(next);
  }, []);

  const tier = detectTier({
    peerCount: peers.length,
    samples,
    multiWindow: typeof BroadcastChannel !== 'undefined',
    manualOverride: bogusCoords,
  });

  return {
    supported: typeof BroadcastChannel !== 'undefined',
    peers,
    tier,
    selection,
    select,
    bogusCoords,
    setBogusCoords,
  };
}
