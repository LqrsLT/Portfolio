// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPresence, HEARTBEAT_MS, MISSED_BEATS, type Peer } from './presence';

const RECT = { x: 0, y: 0, w: 100, h: 100 };

// Synchronous stand-in for the real thing, so a test can assert without waiting on
// the task queue. Same contract: a channel never hears its own messages.
class FakeChannel {
  static buses = new Map<string, Set<FakeChannel>>();
  onmessage: ((event: { data: unknown }) => void) | null = null;
  private bus: Set<FakeChannel>;

  constructor(readonly name: string) {
    this.bus = FakeChannel.buses.get(name) ?? new Set();
    FakeChannel.buses.set(name, this.bus);
    this.bus.add(this);
  }

  postMessage(data: unknown) {
    for (const peer of this.bus) {
      if (peer !== this) {
        peer.onmessage?.({ data });
      }
    }
  }

  close() {
    this.bus.delete(this);
  }
}

beforeEach(() => {
  FakeChannel.buses.clear();
  vi.stubGlobal('BroadcastChannel', FakeChannel);
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function open(id: string, kind: 'main' | 'pop' = 'main') {
  return createPresence({ id, kind, rect: RECT, channelName: 'test' });
}

function ids(peers: Peer[]): string[] {
  return peers.map((p) => p.id).sort();
}

describe('createPresence', () => {
  it('reports unsupported without BroadcastChannel', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const presence = open('a');
    expect(presence.supported).toBe(false);
    expect(presence.peers()).toEqual([]);
  });

  it('lets two windows discover each other', () => {
    const a = open('a');
    const b = open('b', 'pop');
    expect(ids(a.peers())).toEqual(['b']);
    expect(ids(b.peers())).toEqual(['a']);
    a.stop();
    b.stop();
  });

  it('tells a subscriber the current peers straight away', () => {
    const a = open('a');
    const b = open('b');
    const seen: string[][] = [];
    a.subscribe((peers) => seen.push(ids(peers)));
    expect(seen[0]).toEqual(['b']);
    a.stop();
    b.stop();
  });

  it('keeps a beating peer alive', () => {
    const a = open('a');
    const b = open('b');
    vi.advanceTimersByTime(HEARTBEAT_MS * (MISSED_BEATS + 2));
    expect(ids(a.peers())).toEqual(['b']);
    a.stop();
    b.stop();
  });

  it('prunes a peer that stops beating', () => {
    const a = open('a');
    const ghost = new FakeChannel('test');
    ghost.postMessage({ type: 'here', id: 'ghost', kind: 'pop', rect: RECT });
    expect(ids(a.peers())).toEqual(['ghost']);

    vi.advanceTimersByTime(HEARTBEAT_MS * (MISSED_BEATS + 1));
    expect(a.peers()).toEqual([]);
    a.stop();
  });

  it('drops a peer that leaves without waiting for the timeout', () => {
    const a = open('a');
    const b = open('b');
    b.stop();
    expect(a.peers()).toEqual([]);
    a.stop();
  });

  it('broadcasts a new rect to the other window', () => {
    const a = open('a');
    const b = open('b');
    a.setRect({ x: 40, y: 50, w: 10, h: 10 });
    expect(b.peers()[0].rect).toEqual({ x: 40, y: 50, w: 10, h: 10 });
    a.stop();
    b.stop();
  });

  it('stops beating once stopped', () => {
    const a = open('a');
    const b = open('b');
    const seen: string[][] = [];
    b.subscribe((peers) => seen.push(ids(peers)));
    a.stop();
    vi.advanceTimersByTime(HEARTBEAT_MS * (MISSED_BEATS + 1));
    expect(b.peers()).toEqual([]);
    b.stop();
  });

  it('unsubscribes cleanly', () => {
    const a = open('a');
    const calls: number[] = [];
    const off = a.subscribe((peers) => calls.push(peers.length));
    off();
    open('b');
    expect(calls).toHaveLength(1);
    a.stop();
  });
});

describe('what a window holds', () => {
  it('tells the others which project it is showing', () => {
    const main = open('a');
    open('b', 'pop').setHolds('detail:esread');

    expect(main.peers().find((p) => p.id === 'b')?.holds).toBe('detail:esread');
  });

  it('holds nothing until it says otherwise', () => {
    const main = open('a');
    open('b', 'pop');

    expect(main.peers().find((p) => p.id === 'b')?.holds).toBeNull();
  });

  it('announces what it holds as soon as it joins', () => {
    const main = createPresence({
      id: 'a',
      kind: 'main',
      rect: RECT,
      channelName: 'test',
    });
    createPresence({
      id: 'b',
      kind: 'pop',
      rect: RECT,
      holds: 'detail:flux',
      channelName: 'test',
    });

    expect(main.peers().find((p) => p.id === 'b')?.holds).toBe('detail:flux');
  });

  it('follows a window that swaps what it holds', () => {
    const main = open('a');
    const pop = open('b', 'pop');

    pop.setHolds('detail:esread');
    pop.setHolds('detail:escam');

    expect(main.peers().find((p) => p.id === 'b')?.holds).toBe('detail:escam');
  });

  it('ignores a window id that means nothing here', () => {
    const main = open('a');
    open('b', 'pop').setHolds('detail:../etc/passwd' as never);

    expect(main.peers().find((p) => p.id === 'b')?.holds).toBeNull();
  });
});

describe('a window holding several projects', () => {
  it('says how many it has', () => {
    const main = open('a');
    open('b', 'pop').setHolds('detail:esread', 3);

    expect(main.peers().find((p) => p.id === 'b')?.heldCount).toBe(3);
  });

  it('counts one when a window does not say', () => {
    const main = open('a');
    open('b', 'pop').setHolds('detail:esread');

    expect(main.peers().find((p) => p.id === 'b')?.heldCount).toBe(1);
  });

  it('counts nothing for a window holding nothing', () => {
    const main = open('a');
    open('b', 'pop').setHolds(null);

    expect(main.peers().find((p) => p.id === 'b')?.heldCount).toBe(0);
  });

  it('refuses a count that is not a count', () => {
    const main = open('a');
    const noise = new FakeChannel('test');
    noise.postMessage({
      type: 'here',
      id: 'c',
      kind: 'pop',
      rect: RECT,
      holds: 'detail:esread',
      heldCount: 'lots',
    });

    expect(main.peers().find((p) => p.id === 'c')?.heldCount).toBe(0);
  });
});
