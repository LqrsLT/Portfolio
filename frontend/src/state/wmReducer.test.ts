import { describe, expect, it } from 'vitest';
import {
  initialWmState,
  tiledDetail,
  tiledWindows,
  visibleWindows,
  wmReducer,
  type WmState,
} from './wmReducer';
import { detailId, type WindowId } from '../wm/types';

const ESREAD = detailId('esread');
const ESCAM = detailId('escam');

function open(state: WmState, slug: string): WmState {
  return wmReducer(state, { type: 'OPEN_DETAIL', slug });
}

function float(state: WmState, id: WindowId): WmState {
  return wmReducer(state, {
    type: 'FLOAT_WINDOW',
    id,
    pos: { x: 10, y: 10 },
    size: { w: 300, h: 200 },
    home: 'r1',
  });
}

describe('wmReducer', () => {
  it('starts on workspace 1 focused on about with no project open', () => {
    expect(initialWmState).toEqual({
      details: [],
      focused: 'about',
      workspace: 1,
      splits: {},
      placement: {},
      floating: {},
    });
  });

  it('opens a project and focuses it', () => {
    const s = open(initialWmState, 'esread');
    expect(s.details).toEqual(['esread']);
    expect(s.focused).toBe(ESREAD);
  });

  it('replaces the project in the grid instead of stacking', () => {
    const s = open(open(initialWmState, 'esread'), 'escam');
    expect(s.details).toEqual(['escam']);
    expect(visibleWindows(s)).toHaveLength(6);
  });

  it('keeps a popped out project when another one opens', () => {
    const floated = float(open(initialWmState, 'esread'), ESREAD);
    const s = open(floated, 'escam');
    expect(s.details).toEqual(['esread', 'escam']);
    expect(s.floating[ESREAD]).toBeDefined();
    expect(tiledDetail(s)).toBe('escam');
  });

  it('opening a project that is already open just focuses it', () => {
    const floated = float(open(initialWmState, 'esread'), ESREAD);
    const s = open(open(floated, 'escam'), 'esread');
    expect(s.details).toEqual(['esread', 'escam']);
    expect(s.focused).toBe(ESREAD);
  });

  it('closes the project in the grid and returns focus to the list', () => {
    const s = wmReducer(open(initialWmState, 'esread'), {
      type: 'CLOSE_DETAIL',
    });
    expect(s.details).toEqual([]);
    expect(s.focused).toBe('projects');
  });

  it('closes one project by name and leaves the others', () => {
    const two = open(float(open(initialWmState, 'esread'), ESREAD), 'escam');
    const s = wmReducer(two, { type: 'CLOSE_DETAIL', slug: 'esread' });
    expect(s.details).toEqual(['escam']);
    expect(s.floating[ESREAD]).toBeUndefined();
  });

  it('ignores focus on a window that is not open', () => {
    expect(wmReducer(initialWmState, { type: 'FOCUS', id: ESREAD })).toBe(
      initialWmState,
    );
  });

  it('focuses the terminal, which is always there to focus', () => {
    const s = wmReducer(initialWmState, { type: 'FOCUS', id: 'terminal' });
    expect(s.focused).toBe('terminal');
  });

  it('switches workspace', () => {
    expect(
      wmReducer(initialWmState, { type: 'SET_WORKSPACE', ws: 2 }).workspace,
    ).toBe(2);
  });

  it('records where a seam was dragged', () => {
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
});

describe('floating windows', () => {
  const floated = float(initialWmState, 'terminal');

  it('takes a window out of the grid and focuses it', () => {
    expect(floated.focused).toBe('terminal');
    expect(floated.floating.terminal).toEqual({
      pos: { x: 10, y: 10 },
      size: { w: 300, h: 200 },
      home: 'r1',
    });
    expect(tiledWindows(floated)).not.toContain('terminal');
    expect(visibleWindows(floated)).toContain('terminal');
  });

  it('moves and resizes only while it floats', () => {
    const moved = wmReducer(floated, {
      type: 'MOVE_WINDOW',
      id: 'terminal',
      pos: { x: 80, y: 40 },
    });
    const sized = wmReducer(moved, {
      type: 'RESIZE_WINDOW',
      id: 'terminal',
      size: { w: 500, h: 400 },
    });
    expect(sized.floating.terminal?.pos).toEqual({ x: 80, y: 40 });
    expect(sized.floating.terminal?.size).toEqual({ w: 500, h: 400 });
  });

  it('will not move a window that is tiled', () => {
    const s = wmReducer(initialWmState, {
      type: 'MOVE_WINDOW',
      id: 'cv',
      pos: { x: 5, y: 5 },
    });
    expect(s).toBe(initialWmState);
  });

  it('puts a window back and swaps whoever was sitting there', () => {
    const s = wmReducer(floated, {
      type: 'TILE_WINDOW',
      id: 'terminal',
      slot: 'r2',
      displaced: 'cv',
    });
    expect(s.floating.terminal).toBeUndefined();
    expect(s.placement).toEqual({ r2: 'terminal', r1: 'cv' });
    expect(tiledWindows(s)).toContain('terminal');
  });

  it('drops it straight in when the slot is free', () => {
    const s = wmReducer(floated, {
      type: 'TILE_WINDOW',
      id: 'terminal',
      slot: 'l3',
    });
    expect(s.placement).toEqual({ l3: 'terminal' });
  });

  it('gives a new project the slot the old one was moved to', () => {
    const opened = open(initialWmState, 'esread');
    const moved = wmReducer(
      wmReducer(opened, {
        type: 'FLOAT_WINDOW',
        id: ESREAD,
        pos: { x: 0, y: 0 },
        size: { w: 10, h: 10 },
        home: 'r1',
      }),
      { type: 'TILE_WINDOW', id: ESREAD, slot: 'l1', displaced: 'about' },
    );
    const s = open(moved, 'escam');
    expect(s.placement.l1).toBe(ESCAM);
  });
});
