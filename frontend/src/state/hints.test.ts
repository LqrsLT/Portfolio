// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HINTS, markHintSeen, seenHints } from './hints';

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe('hints', () => {
  it('remembers a hint once it has been seen', () => {
    expect(seenHints().has('throw')).toBe(false);
    markHintSeen('throw');
    expect(seenHints().has('throw')).toBe(true);
  });

  it('keeps the hints apart', () => {
    markHintSeen('throw');
    expect(seenHints().has('shelf')).toBe(false);
  });

  it('does not mind being told twice', () => {
    markHintSeen('shelf');
    markHintSeen('shelf');
    expect([...seenHints()]).toEqual(['shelf']);
  });

  it('ignores anything it did not write', () => {
    window.localStorage.setItem('wm.hints.v1', '{"not":"an array"}');
    expect(seenHints().size).toBe(0);

    window.localStorage.setItem('wm.hints.v1', '["throw","made-up"]');
    expect([...seenHints()]).toEqual(['throw']);

    window.localStorage.setItem('wm.hints.v1', 'not json at all');
    expect(seenHints().size).toBe(0);
  });

  it('survives a browser with storage switched off', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });

    expect(seenHints().size).toBe(0);
    expect(() => markHintSeen('throw')).not.toThrow();
  });

  it('says something for every hint it knows', () => {
    for (const text of Object.values(HINTS)) {
      expect(text.length).toBeGreaterThan(10);
    }
  });
});
