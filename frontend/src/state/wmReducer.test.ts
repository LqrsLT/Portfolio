import { describe, expect, it } from 'vitest';
import { initialWmState, visibleTiles, wmReducer } from './wmReducer';

describe('wmReducer', () => {
  it('starts on workspace 1 focused on about with no detail', () => {
    expect(initialWmState).toEqual({
      detailSlug: null,
      focused: 'about',
      workspace: 1,
    });
  });

  it('opens a detail and focuses it', () => {
    const s = wmReducer(initialWmState, {
      type: 'OPEN_DETAIL',
      slug: 'esread',
    });
    expect(s.detailSlug).toBe('esread');
    expect(s.focused).toBe('detail');
  });

  it('replaces the open detail instead of stacking', () => {
    const a = wmReducer(initialWmState, {
      type: 'OPEN_DETAIL',
      slug: 'esread',
    });
    const b = wmReducer(a, { type: 'OPEN_DETAIL', slug: 'escam' });
    expect(b.detailSlug).toBe('escam');
    expect(visibleTiles(b)).toHaveLength(5);
  });

  it('close returns focus to projects', () => {
    const a = wmReducer(initialWmState, {
      type: 'OPEN_DETAIL',
      slug: 'esread',
    });
    const b = wmReducer(a, { type: 'CLOSE_DETAIL' });
    expect(b.detailSlug).toBeNull();
    expect(b.focused).toBe('projects');
  });

  it('ignores focus on a window that is not visible', () => {
    const s = wmReducer(initialWmState, { type: 'FOCUS', id: 'detail' });
    expect(s).toBe(initialWmState);
  });

  it('focuses a window that is visible', () => {
    const s = wmReducer(initialWmState, { type: 'FOCUS', id: 'cv' });
    expect(s.focused).toBe('cv');
    expect(s.detailSlug).toBeNull();
  });

  it('focuses the detail tile once it is open', () => {
    const open = wmReducer(initialWmState, { type: 'OPEN_DETAIL', slug: 'esread' });
    const s = wmReducer(wmReducer(open, { type: 'FOCUS', id: 'about' }), {
      type: 'FOCUS',
      id: 'detail',
    });
    expect(s.focused).toBe('detail');
  });

  it('switches workspace', () => {
    const s = wmReducer(initialWmState, { type: 'SET_WORKSPACE', ws: 2 });
    expect(s.workspace).toBe(2);
  });

  it('derives visible tiles with detail directly after projects', () => {
    expect(visibleTiles(initialWmState)).toEqual([
      'about',
      'projects',
      'skills',
      'cv',
    ]);
    const s = wmReducer(initialWmState, {
      type: 'OPEN_DETAIL',
      slug: 'esread',
    });
    expect(visibleTiles(s)).toEqual([
      'about',
      'projects',
      'detail',
      'skills',
      'cv',
    ]);
  });

  it('close is a no-op when no detail is open', () => {
    const s = wmReducer(initialWmState, { type: 'CLOSE_DETAIL' });
    expect(s).toEqual({ ...initialWmState, focused: 'projects' });
  });
});
