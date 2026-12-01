import { describe, expect, it } from 'vitest';
import { KONAMI, konamiStep } from './useKonami';

const typed = (keys: readonly string[]) => keys.reduce(konamiStep, 0);

describe('konamiStep', () => {
  it('reaches the end on the whole code', () => {
    expect(typed(KONAMI)).toBe(KONAMI.length);
  });

  it('takes a capital B and A too', () => {
    expect(typed([...KONAMI.slice(0, -2), 'B', 'A'])).toBe(KONAMI.length);
  });

  it('starts over on a wrong key', () => {
    expect(typed(['ArrowUp', 'ArrowUp', 'x'])).toBe(0);
  });

  it('keeps counting through an extra up at the start', () => {
    expect(typed(['ArrowUp', ...KONAMI])).toBe(KONAMI.length);
  });
});
