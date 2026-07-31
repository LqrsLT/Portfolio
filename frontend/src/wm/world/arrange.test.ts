import { describe, expect, it } from 'vitest';
import type { Rect } from '../types';
import {
  aim,
  catchers,
  edgeFraction,
  entryEdge,
  exitEdge,
} from './arrange';
import type { Peer } from './presence';

const SIZE = { w: 1000, h: 500 };

function peer(id: string, rect: Rect): Peer {
  return { id, kind: 'pop', rect, holds: null, heldCount: 0, seen: 0 };
}

describe('exitEdge', () => {
  it('reads the side off the dominant axis', () => {
    expect(exitEdge({ x: 3, y: 0 })).toBe('right');
    expect(exitEdge({ x: -3, y: 0 })).toBe('left');
    expect(exitEdge({ x: 0, y: 3 })).toBe('bottom');
    expect(exitEdge({ x: 0, y: -3 })).toBe('top');
  });

  it('forgives a diagonal flick', () => {
    expect(exitEdge({ x: 4, y: 1 })).toBe('right');
    expect(exitEdge({ x: 1, y: -4 })).toBe('top');
  });
});

describe('entryEdge', () => {
  it('enters through the far side of the one it left', () => {
    expect(entryEdge('right')).toBe('left');
    expect(entryEdge('top')).toBe('bottom');
  });
});

describe('edgeFraction', () => {
  it('measures down a vertical edge', () => {
    expect(edgeFraction({ x: 990, y: 250 }, SIZE, 'right')).toBeCloseTo(0.5);
    expect(edgeFraction({ x: 990, y: 100 }, SIZE, 'right')).toBeCloseTo(0.2);
  });

  it('measures across a horizontal edge', () => {
    expect(edgeFraction({ x: 250, y: 5 }, SIZE, 'top')).toBeCloseTo(0.25);
  });

  it('stays inside the edge when the pointer left the window', () => {
    expect(edgeFraction({ x: 990, y: -80 }, SIZE, 'right')).toBe(0);
    expect(edgeFraction({ x: 990, y: 900 }, SIZE, 'right')).toBe(1);
  });
});

describe('aim', () => {
  const from: Rect = { x: 0, y: 0, w: 800, h: 600 };
  const right = peer('right', { x: 900, y: 0, w: 800, h: 600 });
  const left = peer('left', { x: -900, y: 0, w: 800, h: 600 });

  it('picks the window the throw is heading at', () => {
    expect(aim({ from, peers: [left, right], velocity: { x: 2, y: 0 } })?.id).toBe(
      'right',
    );
    expect(aim({ from, peers: [left, right], velocity: { x: -2, y: 0 } })?.id).toBe(
      'left',
    );
  });

  it('catches nothing when the throw goes nowhere near a window', () => {
    expect(aim({ from, peers: [right], velocity: { x: 0, y: -2 } })).toBeNull();
  });

  it('ignores a throw with no speed', () => {
    expect(aim({ from, peers: [right], velocity: { x: 0, y: 0 } })).toBeNull();
  });

  it('takes the nearer of two windows the same way', () => {
    const far = peer('far', { x: 4000, y: 0, w: 800, h: 600 });
    expect(
      aim({ from, peers: [far, right], velocity: { x: 2, y: 0 } })?.id,
    ).toBe('right');
  });

  it('finds nobody when there is nobody', () => {
    expect(aim({ from, peers: [], velocity: { x: 2, y: 0 } })).toBeNull();
  });
});

describe('catchers', () => {
  it('keeps the order steady so the list can be clicked', () => {
    const a = peer('a', { x: 0, y: 0, w: 1, h: 1 });
    const b = peer('b', { x: 0, y: 0, w: 1, h: 1 });
    expect(catchers([b, a]).map((p) => p.id)).toEqual(['a', 'b']);
  });
});
