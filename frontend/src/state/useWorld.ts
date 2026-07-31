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
import { aim, edgeFraction, entryEdge, exitEdge } from '../wm/world/arrange';
import {
  createToss,
  flightTime,
  type Toss,
  type TossChannel,
} from '../wm/world/toss';
import type { Point } from '../wm/types';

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

export interface ThrowInput {
  slug: string;
  // where the pointer let go, in this window's own coordinates
  at: Point;
  velocity: Point;
  // chosen by hand when the coordinates are too fake to aim with
  target?: Peer | null;
  instant?: boolean;
}

export interface World {
  supported: boolean;
  peers: Peer[];
  tier: Tier;
  selection: Selection | null;
  select: (selection: Selection | null) => void;
  bogusCoords: boolean;
  setBogusCoords: (value: boolean) => void;
  // true when a window took it, false when the throw found nobody
  throwProject: (input: ThrowInput) => boolean;
  caught: Toss | null;
  clearCaught: () => void;
}

// The empty space between two windows along the axis of the throw, real only when
// the browser reports where its windows are.
function gapBetween(from: Rect, to: Rect, edge: ReturnType<typeof exitEdge>) {
  switch (edge) {
    case 'right':
      return to.x - (from.x + from.w);
    case 'left':
      return from.x - (to.x + to.w);
    case 'bottom':
      return to.y - (from.y + from.h);
    default:
      return from.y - (to.y + to.h);
  }
}

export function useWorld(
  kind: PeerKind,
  holds: WindowId | null = null,
  heldCount = holds ? 1 : 0,
): World {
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
  const toss = useRef<TossChannel | null>(null);
  const [caught, setCaught] = useState<Toss | null>(null);

  useEffect(() => {
    const channel = createPresence({
      id,
      kind,
      rect: ownRect(),
      holds,
      heldCount,
    });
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
    presence.current?.setHolds(holds, heldCount);
  }, [holds, heldCount]);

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

  useEffect(() => {
    const channel = createToss({ id });
    toss.current = channel;
    const off = channel.subscribe(setCaught);
    return () => {
      off();
      channel.stop();
      toss.current = null;
    };
  }, [id]);

  const clearCaught = useCallback(() => setCaught(null), []);

  const tier = detectTier({
    peerCount: peers.length,
    samples,
    multiWindow: typeof BroadcastChannel !== 'undefined',
    manualOverride: bogusCoords,
  });

  const throwProject = useCallback(
    ({ slug, at, velocity, target, instant }: ThrowInput) => {
      const real = tier === 'T0';
      const from = ownRect();
      const catcher = target ?? (real ? aim({ from, peers, velocity }) : null);
      if (!catcher || !toss.current) {
        return false;
      }

      const exit = exitEdge(velocity);
      const speed = Math.hypot(velocity.x, velocity.y);
      const gap = real ? gapBetween(from, catcher.rect, exit) : null;

      toss.current.send({
        from: id,
        to: catcher.id,
        slug,
        edge: entryEdge(exit),
        at: edgeFraction(
          at,
          { w: window.innerWidth, h: window.innerHeight },
          exit,
        ),
        speed,
        flightMs: instant ? 0 : flightTime(gap, speed),
      });
      return true;
    },
    [id, peers, tier],
  );

  return {
    supported: typeof BroadcastChannel !== 'undefined',
    peers,
    tier,
    selection,
    select,
    bogusCoords,
    setBogusCoords,
    throwProject,
    caught,
    clearCaught,
  };
}
