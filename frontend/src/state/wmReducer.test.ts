import { describe, expect, it } from 'vitest';
import {
  initialWmState,
  tiledColumns,
  currentDetail,
  tiledWindows,
  visibleWindows,
  wmReducer,
  type WmState,
} from './wmReducer';
import { DEFAULT_COLUMNS } from '../wm/grid';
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
  });
}

describe('wmReducer', () => {
  it('starts on workspace 1 with the default arrangement', () => {
    expect(initialWmState.details).toEqual([]);
    expect(initialWmState.focused).toBe('about');
    expect(initialWmState.workspace).toBe(1);
    expect(initialWmState.columns).toEqual(DEFAULT_COLUMNS);
    expect(initialWmState.floating).toEqual({});
  });

  it('opens a project into the third column and focuses it', () => {
    const s = open(initialWmState, 'esread');
    expect(s.details).toEqual(['esread']);
    expect(s.focused).toBe(ESREAD);
    expect(tiledColumns(s)[2]).toEqual([ESREAD]);
  });

  it('leaves the third column empty until a project opens', () => {
    expect(tiledColumns(initialWmState)[2]).toEqual([]);
  });

  it('opens a second project next to the first instead of replacing it', () => {
    const s = open(open(initialWmState, 'esread'), 'escam');
    expect(s.details).toEqual(['esread', 'escam']);
    expect(tiledColumns(s)[2]).toEqual([ESREAD, ESCAM]);
  });

  it('holds three projects and drops the oldest for a fourth', () => {
    const three = open(open(open(initialWmState, 'a'), 'b'), 'c');
    expect(three.details).toEqual(['a', 'b', 'c']);

    const s = open(three, 'd');
    expect(s.details).toEqual(['b', 'c', 'd']);
  });

  it('keeps a popped out project when another one opens', () => {
    const s = open(float(open(initialWmState, 'esread'), ESREAD), 'escam');
    expect(s.details).toEqual(['esread', 'escam']);
    expect(s.floating[ESREAD]).toBeDefined();
    expect(currentDetail(s)).toBe('escam');
  });

  it('opening a project that is already open just focuses it', () => {
    const floated = float(open(initialWmState, 'esread'), ESREAD);
    const s = open(open(floated, 'escam'), 'esread');
    expect(s.details).toEqual(['esread', 'escam']);
    expect(s.focused).toBe(ESREAD);
  });

  it('closes the project in the grid and empties the column again', () => {
    const s = wmReducer(open(initialWmState, 'esread'), {
      type: 'CLOSE_DETAIL',
    });
    expect(s.details).toEqual([]);
    expect(s.focused).toBe('projects');
    expect(tiledColumns(s)[2]).toEqual([]);
  });

  it('closes one project by name and leaves the others', () => {
    const two = open(float(open(initialWmState, 'esread'), ESREAD), 'escam');
    const s = wmReducer(two, { type: 'CLOSE_DETAIL', slug: 'esread' });
    expect(s.details).toEqual(['escam']);
    expect(s.floating[ESREAD]).toBeUndefined();
  });

  it('lists its windows in an order that does not follow the columns', () => {
    const moved = wmReducer(float(initialWmState, 'about'), {
      type: 'TILE_WINDOW',
      id: 'about',
      column: 1,
      neighbour: 'cv',
    });
    expect(visibleWindows(moved)).toEqual(visibleWindows(initialWmState));
  });

  it('ignores focus on a window that is not open', () => {
    expect(wmReducer(initialWmState, { type: 'FOCUS', id: ESREAD })).toBe(
      initialWmState,
    );
  });

  it('switches workspace', () => {
    expect(
      wmReducer(initialWmState, { type: 'SET_WORKSPACE', ws: 2 }).workspace,
    ).toBe(2);
  });

  it('moves weight between two columns when a seam is dragged', () => {
    const s = wmReducer(initialWmState, {
      type: 'RESIZE_SEAM',
      id: 'col:0',
      at: 0.7,
    });
    expect(s.columnWeights[0] / s.columnWeights[1]).toBeCloseTo(0.7 / 0.3);
  });
});

describe('floating windows', () => {
  const floated = float(initialWmState, 'terminal');

  it('takes a window out of the grid and focuses it', () => {
    expect(floated.focused).toBe('terminal');
    expect(floated.floating.terminal).toEqual({
      pos: { x: 10, y: 10 },
      size: { w: 300, h: 200 },
    });
    expect(tiledWindows(floated)).not.toContain('terminal');
    expect(tiledColumns(floated)[0]).toEqual(['about', 'skills']);
  });

  it('remembers where it came from without being told', () => {
    // its place in the columns is untouched, so putting it back needs no memory
    expect(floated.columns).toEqual(initialWmState.columns);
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

  it('puts a window back above whatever it was dropped on', () => {
    const s = wmReducer(floated, {
      type: 'TILE_WINDOW',
      id: 'terminal',
      column: 1,
      neighbour: 'cv',
    });
    expect(s.floating.terminal).toBeUndefined();
    expect(tiledColumns(s)[1]).toEqual(['projects', 'terminal', 'cv']);
    expect(tiledColumns(s)[0]).toEqual(['about', 'skills']);
  });

  it('appends when it was dropped below everything', () => {
    const s = wmReducer(floated, {
      type: 'TILE_WINDOW',
      id: 'terminal',
      column: 1,
      neighbour: null,
    });
    expect(tiledColumns(s)[1]).toEqual(['projects', 'cv', 'terminal']);
  });

  it('lets a window join the third column once a project opened it', () => {
    const opened = open(initialWmState, 'esread');
    const s = wmReducer(float(opened, 'cv'), {
      type: 'TILE_WINDOW',
      id: 'cv',
      column: 2,
      neighbour: null,
    });
    expect(tiledColumns(s)[2]).toEqual([ESREAD, 'cv']);
  });
});

describe('the admin window', () => {
  const open = () => wmReducer(initialWmState, { type: 'OPEN_ADMIN' });

  it('is not on the desk until it is asked for', () => {
    expect(visibleWindows(initialWmState)).not.toContain('admin');
  });

  it('opens into a seat and takes the focus', () => {
    const s = open();
    expect(visibleWindows(s)).toContain('admin');
    expect(s.columns.flat()).toContain('admin');
    expect(s.focused).toBe('admin');
  });

  it('leaves the columns when closed', () => {
    const s = wmReducer(open(), { type: 'CLOSE_ADMIN' });
    expect(visibleWindows(s)).not.toContain('admin');
    expect(s.columns.flat()).not.toContain('admin');
    expect(s.focused).toBe('about');
  });

  it('only focuses when it is already open', () => {
    const s = wmReducer(open(), { type: 'OPEN_ADMIN' });
    expect(s.columns.flat().filter((id) => id === 'admin')).toHaveLength(1);
  });
});
