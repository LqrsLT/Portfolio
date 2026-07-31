// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSync, type Selection } from './sync';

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

afterEach(() => vi.unstubAllGlobals());

const open = (id: string) => createSync({ id, channelName: 'test' });
const PROJECT: Selection = { kind: 'project', id: 'esread' };
const TECH: Selection = { kind: 'tech', id: 'cpp' };

describe('createSync', () => {
  it('keeps working in a single tab without BroadcastChannel', () => {
    vi.stubGlobal('BroadcastChannel', undefined);
    const solo = open('a');
    expect(solo.supported).toBe(false);
    solo.set(PROJECT);
    expect(solo.get()).toEqual(PROJECT);
  });

  it('carries a selection from one window to the other', () => {
    const a = open('a');
    const b = open('b');
    a.set(PROJECT);
    expect(b.get()).toEqual(PROJECT);
    a.stop();
    b.stop();
  });

  it('carries a selection back the other way', () => {
    const a = open('a');
    const b = open('b');
    b.set(TECH);
    expect(a.get()).toEqual(TECH);
    a.stop();
    b.stop();
  });

  it('tells subscribers on both sides', () => {
    const a = open('a');
    const b = open('b');
    const seen: (Selection | null)[] = [];
    b.subscribe((s) => seen.push(s));
    a.set(PROJECT);
    expect(seen).toEqual([null, PROJECT]);
    a.stop();
    b.stop();
  });

  it('does not echo a write back to the window that made it', () => {
    const a = open('a');
    const b = open('b');
    const seen: (Selection | null)[] = [];
    a.subscribe((s) => seen.push(s));
    a.set(PROJECT);
    expect(seen).toEqual([null, PROJECT]);
    a.stop();
    b.stop();
  });

  it('clears a selection everywhere', () => {
    const a = open('a');
    const b = open('b');
    a.set(PROJECT);
    a.set(null);
    expect(b.get()).toBeNull();
    a.stop();
    b.stop();
  });

  it('hands the current selection to a window that joins late', () => {
    const a = open('a');
    a.set(PROJECT);
    const late = open('late');
    expect(late.get()).toEqual(PROJECT);
    a.stop();
    late.stop();
  });

  it('lets the later write win', () => {
    const a = open('a');
    const b = open('b');
    a.set(PROJECT);
    b.set(TECH);
    expect(a.get()).toEqual(TECH);
    expect(b.get()).toEqual(TECH);
    a.stop();
    b.stop();
  });

  it('ignores messages once stopped', () => {
    const a = open('a');
    const b = open('b');
    a.stop();
    b.set(TECH);
    expect(a.get()).toBeNull();
    b.stop();
  });
});
