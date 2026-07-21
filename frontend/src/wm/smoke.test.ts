import { describe, expect, it } from 'vitest';

describe('toolchain', () => {
  it('runs typescript tests', () => {
    const n: number = 2;
    expect(n + n).toBe(4);
  });
});
