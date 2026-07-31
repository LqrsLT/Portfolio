import { describe, expect, it } from 'vitest';
import { initialWmState, visibleTiles, wmReducer } from './wmReducer';

describe('wmReducer', () => {
  it('starts on workspace 1 focused on about with no detail', () => {
    expect(initialWmState).toEqual({
      detailSlug: null,
      focused: 'about',
      workspace: 1,
      terminalPos: null,
      terminalSize: null,
      splits: {},
    });
  });

  it('records where a seam was dragged', () => {
    const s = wmReducer(initialWmState, {
      type: 'RESIZE_SEAM',
      id: 'columns',
      at: 0.62,
    });
    expect(s.splits).toEqual({ columns: 0.62 });
  });

  it('keeps the seams it already knows when another moves', () => {
    const first = wmReducer(initialWmState, {
      type: 'RESIZE_SEAM',
      id: 'columns',
      at: 0.62,
    });
    const s = wmReducer(first, {
      type: 'RESIZE_SEAM',
      id: 'left-top',
      at: 0.3,
    });
    expect(s.splits).toEqual({ columns: 0.62, 'left-top': 0.3 });
  });

  it('remembers a resized terminal', () => {
    const s = wmReducer(initialWmState, {
      type: 'RESIZE_TERMINAL',
      size: { w: 600, h: 320 },
    });
    expect(s.terminalSize).toEqual({ w: 600, h: 320 });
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
    const open = wmReducer(initialWmState, {
      type: 'OPEN_DETAIL',
      slug: 'esread',
    });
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

  it('focuses the terminal, which is always there to focus', () => {
    const s = wmReducer(initialWmState, { type: 'FOCUS', id: 'terminal' });
    expect(s.focused).toBe('terminal');
  });

  it('keeps the terminal focusable with a detail tile open', () => {
    const open = wmReducer(initialWmState, {
      type: 'OPEN_DETAIL',
      slug: 'esread',
    });
    const s = wmReducer(open, { type: 'FOCUS', id: 'terminal' });
    expect(s.focused).toBe('terminal');
  });

  it('remembers where the terminal was dragged', () => {
    const s = wmReducer(initialWmState, {
      type: 'MOVE_TERMINAL',
      pos: { x: 40, y: 120 },
    });
    expect(s.terminalPos).toEqual({ x: 40, y: 120 });
  });
});
