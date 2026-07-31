import type { Rect } from '../types';

// T0 has real screen coordinates and can bridge windows with drawn lines, T1 has
// bogus ones (native Wayland) so only sync works, T2 is a single window.
export type Tier = 'T0' | 'T1' | 'T2';

export interface TierInput {
  peerCount: number;
  // every rect this window has seen, its own included, oldest first
  samples: Rect[];
  multiWindow: boolean;
  manualOverride?: boolean;
}

export const SAMPLES_NEEDED = 4;

// Native Wayland hands every window the same origin and never updates it, so a
// run of samples that never moves off zero means the numbers are not real.
export function coordsLookBogus(samples: Rect[]): boolean {
  if (samples.length < SAMPLES_NEEDED) {
    return false;
  }
  return samples.every((rect) => rect.x === 0 && rect.y === 0);
}

export function detectTier({
  peerCount,
  samples,
  multiWindow,
  manualOverride,
}: TierInput): Tier {
  if (!multiWindow || peerCount === 0) {
    return 'T2';
  }
  if (manualOverride) {
    return 'T1';
  }
  return coordsLookBogus(samples) ? 'T1' : 'T0';
}

export function spatialLinesAllowed(
  tier: Tier,
  reducedMotion: boolean,
): boolean {
  return tier === 'T0' && !reducedMotion;
}
