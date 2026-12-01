import { describe, expect, it } from 'vitest';
import { distance, suggest } from './suggest';

describe('distance', () => {
  it('counts the edits between two words', () => {
    expect(distance('kitten', 'sitting')).toBe(3);
    expect(distance('', 'abc')).toBe(3);
    expect(distance('same', 'same')).toBe(0);
    expect(distance('hlep', 'help')).toBe(1);
  });
});

describe('suggest', () => {
  const NAMES = ['help', 'projects', 'skills', 'ls', 'cv'];

  it('finds the name a typo was close to', () => {
    expect(suggest('projetcs', NAMES)).toBe('projects');
    expect(suggest('hlep', NAMES)).toBe('help');
    expect(suggest('hepl', NAMES)).toBe('help');
    expect(suggest('halp', NAMES)).toBe('help');
  });

  it('gives a short word one typo only', () => {
    expect(suggest('cd', NAMES)).toBe('cv');
    expect(suggest('xy', NAMES)).toBe(null);
  });
});
