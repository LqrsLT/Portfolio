import { describe, expect, it } from 'vitest';
import { clampToContainer, dragTo } from './drag';

const SIZE = { w: 200, h: 100 };
const CONTAINER = { w: 1000, h: 600 };

describe('clampToContainer', () => {
  it('leaves a position inside the container alone', () => {
    expect(clampToContainer({ x: 300, y: 200 }, SIZE, CONTAINER)).toEqual({ x: 300, y: 200 });
  });

  it('stops the window at the left and top edges', () => {
    expect(clampToContainer({ x: -50, y: -10 }, SIZE, CONTAINER)).toEqual({ x: 0, y: 0 });
  });

  it('stops the window at the right and bottom edges', () => {
    expect(clampToContainer({ x: 9999, y: 9999 }, SIZE, CONTAINER)).toEqual({ x: 800, y: 500 });
  });

  it('pins a window bigger than its container to the origin', () => {
    expect(clampToContainer({ x: 40, y: 40 }, { w: 1200, h: 800 }, CONTAINER)).toEqual({
      x: 0,
      y: 0,
    });
  });
});

describe('dragTo', () => {
  const origin = { pointer: { x: 500, y: 300 }, window: { x: 100, y: 100 } };

  it('moves the window by the pointer delta', () => {
    expect(dragTo(origin, { x: 560, y: 340 }, SIZE, CONTAINER)).toEqual({ x: 160, y: 140 });
  });

  it('clamps a drag that leaves the container', () => {
    expect(dragTo(origin, { x: 0, y: 0 }, SIZE, CONTAINER)).toEqual({ x: 0, y: 0 });
  });
});
