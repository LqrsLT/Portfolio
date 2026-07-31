import { describe, expect, it } from 'vitest';
import {
  coordsLookBogus,
  detectTier,
  SAMPLES_NEEDED,
  spatialLinesAllowed,
} from './tiers';

const zero = { x: 0, y: 0, w: 800, h: 600 };
const real = { x: 120, y: 40, w: 800, h: 600 };

function repeat(rect: typeof zero, times: number) {
  return Array.from({ length: times }, () => rect);
}

describe('coordsLookBogus', () => {
  it('waits for enough samples before judging', () => {
    expect(coordsLookBogus(repeat(zero, SAMPLES_NEEDED - 1))).toBe(false);
  });

  it('flags coordinates that never leave the origin', () => {
    expect(coordsLookBogus(repeat(zero, SAMPLES_NEEDED))).toBe(true);
  });

  it('accepts coordinates that report a real position', () => {
    expect(coordsLookBogus(repeat(real, SAMPLES_NEEDED))).toBe(false);
  });

  it('accepts a window that starts at the origin and then moves', () => {
    expect(coordsLookBogus([zero, zero, zero, real])).toBe(false);
  });
});

describe('detectTier', () => {
  it('is T2 with no second window', () => {
    expect(
      detectTier({
        peerCount: 0,
        samples: repeat(real, SAMPLES_NEEDED),
        multiWindow: true,
      }),
    ).toBe('T2');
  });

  it('is T2 when multi-window is unavailable', () => {
    expect(
      detectTier({
        peerCount: 2,
        samples: repeat(real, SAMPLES_NEEDED),
        multiWindow: false,
      }),
    ).toBe('T2');
  });

  it('is T0 with a peer and real coordinates', () => {
    expect(
      detectTier({
        peerCount: 1,
        samples: repeat(real, SAMPLES_NEEDED),
        multiWindow: true,
      }),
    ).toBe('T0');
  });

  it('is T1 with a peer and bogus coordinates', () => {
    expect(
      detectTier({
        peerCount: 1,
        samples: repeat(zero, SAMPLES_NEEDED),
        multiWindow: true,
      }),
    ).toBe('T1');
  });

  it('drops to T1 when the visitor says the coordinates are wrong', () => {
    expect(
      detectTier({
        peerCount: 1,
        samples: repeat(real, SAMPLES_NEEDED),
        multiWindow: true,
        manualOverride: true,
      }),
    ).toBe('T1');
  });

  it('stays T2 even with the override on, since there is nothing to bridge', () => {
    expect(
      detectTier({
        peerCount: 0,
        samples: [],
        multiWindow: true,
        manualOverride: true,
      }),
    ).toBe('T2');
  });
});

describe('spatialLinesAllowed', () => {
  it('draws only on T0', () => {
    expect(spatialLinesAllowed('T0', false)).toBe(true);
    expect(spatialLinesAllowed('T1', false)).toBe(false);
    expect(spatialLinesAllowed('T2', false)).toBe(false);
  });

  it('never draws under reduced motion', () => {
    expect(spatialLinesAllowed('T0', true)).toBe(false);
  });
});
