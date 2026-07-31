import type { Rect } from '../types';

export const CHANNEL_NAME = 'wm-world';
export const HEARTBEAT_MS = 250;
export const MISSED_BEATS = 3;

export type PeerKind = 'main' | 'pop';

export interface Peer {
  id: string;
  kind: PeerKind;
  rect: Rect;
  // when this window last heard from the peer, on its own clock, so a peer with a
  // skewed clock is never pruned for it
  seen: number;
}

type PresenceMessage =
  | { type: 'here'; id: string; kind: PeerKind; rect: Rect }
  | { type: 'leave'; id: string };

export interface Presence {
  readonly supported: boolean;
  peers: () => Peer[];
  subscribe: (listener: (peers: Peer[]) => void) => () => void;
  setRect: (rect: Rect) => void;
  stop: () => void;
}

export interface PresenceOptions {
  id: string;
  kind: PeerKind;
  rect: Rect;
  channelName?: string;
  now?: () => number;
}

const EMPTY_RECT: Rect = { x: 0, y: 0, w: 0, h: 0 };

function unsupportedPresence(): Presence {
  return {
    supported: false,
    peers: () => [],
    subscribe: () => () => {},
    setRect: () => {},
    stop: () => {},
  };
}

export function createPresence(options: PresenceOptions): Presence {
  if (typeof BroadcastChannel === 'undefined') {
    return unsupportedPresence();
  }

  const { id, kind, channelName = CHANNEL_NAME, now = () => Date.now() } = options;
  const channel = new BroadcastChannel(channelName);
  const known = new Map<string, Peer>();
  const listeners = new Set<(peers: Peer[]) => void>();
  let rect = options.rect ?? EMPTY_RECT;
  let stopped = false;

  const snapshot = () => [...known.values()];
  const emit = () => {
    const peers = snapshot();
    for (const listener of listeners) {
      listener(peers);
    }
  };

  const announce = () => channel.postMessage({ type: 'here', id, kind, rect });

  const prune = () => {
    const cutoff = now() - HEARTBEAT_MS * MISSED_BEATS;
    let dropped = false;
    for (const [peerId, peer] of known) {
      if (peer.seen < cutoff) {
        known.delete(peerId);
        dropped = true;
      }
    }
    return dropped;
  };

  channel.onmessage = (event: MessageEvent<PresenceMessage>) => {
    const message = event.data;
    if (message.type === 'leave') {
      if (known.delete(message.id)) {
        emit();
      }
      return;
    }

    if (message.type !== 'here') {
      return;
    }

    const seen = known.has(message.id);
    known.set(message.id, {
      id: message.id,
      kind: message.kind,
      rect: message.rect,
      seen: now(),
    });
    // a window that just joined has not heard of us yet
    if (!seen) {
      announce();
    }
    emit();
  };

  const beat = setInterval(() => {
    announce();
    if (prune()) {
      emit();
    }
  }, HEARTBEAT_MS);

  const stop = () => {
    if (stopped) {
      return;
    }
    stopped = true;
    clearInterval(beat);
    channel.postMessage({ type: 'leave', id });
    channel.close();
    window.removeEventListener('pagehide', stop);
    listeners.clear();
  };

  window.addEventListener('pagehide', stop);
  announce();

  return {
    supported: true,
    peers: snapshot,
    subscribe: (listener) => {
      listeners.add(listener);
      listener(snapshot());
      return () => listeners.delete(listener);
    },
    setRect: (next) => {
      rect = next;
      if (!stopped) {
        announce();
      }
    },
    stop,
  };
}
