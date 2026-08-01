import { describe, expect, it } from 'vitest';
import { isThrow, movedEnough, THROW_SPEED, velocity } from './throw';

describe('velocity', () => {
  it('measures how fast the pointer was going when it let go', () => {
    const v = velocity([
      { x: 0, y: 0, t: 0 },
      { x: 50, y: 0, t: 50 },
    ]);
    expect(v.x).toBeCloseTo(1);
    expect(v.y).toBeCloseTo(0);
  });

  it('ignores what the pointer did earlier in the gesture', () => {
    // a long slow drag that ends in a flick to the right
    const v = velocity([
      { x: 0, y: 0, t: 0 },
      { x: 5, y: 0, t: 400 },
      { x: 105, y: 0, t: 500 },
    ]);
    expect(v.x).toBeCloseTo(1);
  });

  it('reads a standstill as no speed', () => {
    const v = velocity([
      { x: 10, y: 10, t: 0 },
      { x: 10, y: 10, t: 60 },
    ]);
    expect(v).toEqual({ x: 0, y: 0 });
  });

  it('survives a single sample and a repeated timestamp', () => {
    expect(velocity([{ x: 1, y: 1, t: 5 }])).toEqual({ x: 0, y: 0 });
    expect(
      velocity([
        { x: 0, y: 0, t: 5 },
        { x: 90, y: 0, t: 5 },
      ]),
    ).toEqual({ x: 0, y: 0 });
  });

  it('keeps the direction of a diagonal flick', () => {
    const v = velocity([
      { x: 0, y: 0, t: 0 },
      { x: 40, y: -40, t: 40 },
    ]);
    expect(v.x).toBeCloseTo(1);
    expect(v.y).toBeCloseTo(-1);
  });
});

describe('isThrow', () => {
  it('takes a flick', () => {
    expect(isThrow({ x: THROW_SPEED + 0.2, y: 0 })).toBe(true);
  });

  it('leaves a slow drag alone', () => {
    expect(isThrow({ x: 0.05, y: 0.05 })).toBe(false);
    expect(isThrow({ x: 0, y: 0 })).toBe(false);
  });

  it('counts speed in any direction', () => {
    expect(isThrow({ x: 0, y: -(THROW_SPEED + 0.1) })).toBe(true);
  });
});

describe('movedEnough', () => {
  it('does not call a click a drag', () => {
    expect(movedEnough({ x: 0, y: 0 }, { x: 2, y: 2 })).toBe(false);
  });

  it('starts once the pointer really travels', () => {
    expect(movedEnough({ x: 0, y: 0 }, { x: 20, y: 0 })).toBe(true);
  });
});
