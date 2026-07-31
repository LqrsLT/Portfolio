import type { Edge } from './arrange';

// Its own channel rather than the presence one, the way sync has its own: a
// throw is a different concern and presence should not have to skip past it.
export const TOSS_CHANNEL = 'wm-toss';

// How long a card spends in the gap when nobody can measure the gap.
export const DEFAULT_FLIGHT_MS = 180;
const MIN_FLIGHT_MS = 60;
const MAX_FLIGHT_MS = 600;

export interface Toss {
  from: string;
  to: string;
  slug: string;
  // the edge of the catcher the card comes in through
  edge: Edge;
  // how far along that edge, 0 to 1
  at: number;
  // px per ms, so the catch carries on at the speed of the throw
  speed: number;
  flightMs: number;
}

type TossMessage = { type: 'toss' } & Toss;

export interface TossChannel {
  readonly supported: boolean;
  send: (toss: Toss) => void;
  subscribe: (listener: (toss: Toss) => void) => () => void;
  stop: () => void;
}

export interface TossOptions {
  id: string;
  channelName?: string;
}

// The real gap divided by the speed thrown, so a card is out of sight for as long
// as crossing it would take. With no coordinates there is no gap to measure.
export function flightTime(gapPx: number | null, speed: number): number {
  if (gapPx === null || speed <= 0) {
    return DEFAULT_FLIGHT_MS;
  }
  const ms = Math.max(gapPx, 0) / speed;
  return Math.min(Math.max(ms, MIN_FLIGHT_MS), MAX_FLIGHT_MS);
}

function isToss(value: unknown): value is TossMessage {
  const m = value as Partial<TossMessage>;
  return (
    !!m &&
    m.type === 'toss' &&
    typeof m.to === 'string' &&
    typeof m.slug === 'string' &&
    typeof m.at === 'number' &&
    Number.isFinite(m.at) &&
    typeof m.flightMs === 'number' &&
    Number.isFinite(m.flightMs)
  );
}

function unsupportedToss(): TossChannel {
  return {
    supported: false,
    send: () => {},
    subscribe: () => () => {},
    stop: () => {},
  };
}

export function createToss({
  id,
  channelName = TOSS_CHANNEL,
}: TossOptions): TossChannel {
  if (typeof BroadcastChannel === 'undefined') {
    return unsupportedToss();
  }

  const channel = new BroadcastChannel(channelName);
  const listeners = new Set<(toss: Toss) => void>();
  let stopped = false;

  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (!isToss(event.data) || event.data.to !== id) {
      return;
    }
    const { from, to, slug, edge, at, speed, flightMs } = event.data;
    for (const listener of listeners) {
      listener({ from, to, slug, edge, at, speed, flightMs });
    }
  };

  return {
    supported: true,
    send: (toss) => {
      if (!stopped) {
        channel.postMessage({ type: 'toss', ...toss });
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    stop: () => {
      stopped = true;
      channel.close();
      listeners.clear();
    },
  };
}
