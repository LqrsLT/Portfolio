// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createToss, DEFAULT_FLIGHT_MS, flightTime, type Toss } from './toss';

// Synchronous stand-in for the real thing. Same contract: a channel never hears
// its own messages.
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
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function open(id: string) {
  return createToss({ id, channelName: 'test' });
}

function toss(to: string, slug = 'esread'): Toss {
  return {
    from: 'main',
    to,
    slug,
    edge: 'left',
    at: 0.42,
    speed: 1.8,
    flightMs: 180,
  };
}

describe('flightTime', () => {
  it('crosses a real gap at the speed it was thrown', () => {
    expect(flightTime(360, 2)).toBe(180);
  });

  it('falls back to one delay when the gap cannot be measured', () => {
    expect(flightTime(null, 2)).toBe(DEFAULT_FLIGHT_MS);
  });

  it('refuses to divide by a standstill', () => {
    expect(flightTime(360, 0)).toBe(DEFAULT_FLIGHT_MS);
  });

  it('keeps a flight watchable at either extreme', () => {
    expect(flightTime(2, 10)).toBeGreaterThanOrEqual(60);
    expect(flightTime(100000, 1)).toBeLessThanOrEqual(600);
  });
});

describe('createToss', () => {
  it('delivers a throw to the window it was aimed at', () => {
    const thrower = open('a');
    const catcher = open('b');
    const caught: Toss[] = [];
    catcher.subscribe((t) => caught.push(t));

    thrower.send(toss('b'));

    expect(caught).toHaveLength(1);
    expect(caught[0].slug).toBe('esread');
    expect(caught[0].at).toBeCloseTo(0.42);
  });

  it('ignores a throw meant for somebody else', () => {
    const thrower = open('a');
    const bystander = open('c');
    const caught: Toss[] = [];
    bystander.subscribe((t) => caught.push(t));

    thrower.send(toss('b'));

    expect(caught).toEqual([]);
  });

  it('does not catch its own throw', () => {
    const thrower = open('a');
    const caught: Toss[] = [];
    thrower.subscribe((t) => caught.push(t));

    thrower.send(toss('a'));

    expect(caught).toEqual([]);
  });

  it('ignores junk on the channel', () => {
    const catcher = open('b');
    const caught: Toss[] = [];
    catcher.subscribe((t) => caught.push(t));

    const noise = new FakeChannel('test');
    noise.postMessage({ type: 'toss', to: 'b' });
    noise.postMessage({ type: 'something-else', to: 'b' });
    noise.postMessage(null);

    expect(caught).toEqual([]);
  });

  it('stops delivering once it is stopped', () => {
    const thrower = open('a');
    const catcher = open('b');
    const caught: Toss[] = [];
    catcher.subscribe((t) => caught.push(t));

    catcher.stop();
    thrower.send(toss('b'));

    expect(caught).toEqual([]);
  });

  it('lets a listener unsubscribe', () => {
    const thrower = open('a');
    const catcher = open('b');
    const caught: Toss[] = [];
    const off = catcher.subscribe((t) => caught.push(t));

    off();
    thrower.send(toss('b'));

    expect(caught).toEqual([]);
  });

  it('works alone, with nobody to throw to', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const alone = createToss({ id: 'a', channelName: 'test' });
    expect(alone.supported).toBe(false);
    expect(() => alone.send(toss('b'))).not.toThrow();
  });
});
