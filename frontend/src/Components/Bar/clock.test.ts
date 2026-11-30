import { describe, expect, it } from 'vitest';
import { formatClock } from './clock';

describe('formatClock', () => {
  it('zero pads hours and minutes', () => {
    expect(formatClock(new Date(2026, 6, 21, 9, 5))).toBe('09:05');
  });

  it('handles the afternoon', () => {
    expect(formatClock(new Date(2026, 6, 21, 14, 32))).toBe('14:32');
  });

  it('shows midnight as 00:00, not 24:00', () => {
    expect(formatClock(new Date(2026, 6, 21, 0, 0))).toBe('00:00');
  });

  it('shows the last minute of the day', () => {
    expect(formatClock(new Date(2026, 6, 21, 23, 59))).toBe('23:59');
  });
});
