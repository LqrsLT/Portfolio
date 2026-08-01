import { describe, expect, it } from 'vitest';
import {
  loadLayout,
  parseLayout,
  saveLayout,
  type StoredLayout,
} from './persist';
import { initialWmState, wmReducer, type WmState } from './wmReducer';
import { detailId } from '../wm/types';

const ESREAD = detailId('esread');

// enough of a Storage to save into and read back, without touching the real one
function fakeStorage(seed: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(seed));
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (key: string) => void map.delete(key),
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

function stored(over: Partial<StoredLayout> = {}): string {
  return JSON.stringify({
    details: [],
    columns: initialWmState.columns,
    columnWeights: initialWmState.columnWeights,
    rowWeights: initialWmState.rowWeights,
    floating: {},
    ...over,
  });
}

describe('saveLayout and loadLayout', () => {
  it('brings a rearranged desktop back', () => {
    const moved: WmState = wmReducer(
      wmReducer(
        wmReducer(initialWmState, { type: 'OPEN_TERMINAL' }),
        {
          type: 'FLOAT_WINDOW',
          id: 'terminal',
          pos: { x: 40, y: 60 },
          size: { w: 320, h: 240 },
        },
      ),
      { type: 'RESIZE_SEAM', id: 'col:0', at: 0.7 },
    );

    const storage = fakeStorage();
    saveLayout(moved, storage);
    const back = loadLayout(storage)!;

    expect(back.columns).toEqual(moved.columns);
    expect(back.columnWeights).toEqual(moved.columnWeights);
    expect(back.floating.terminal).toEqual({
      pos: { x: 40, y: 60 },
      size: { w: 320, h: 240 },
    });
  });

  it('remembers which projects were open', () => {
    const open = wmReducer(initialWmState, {
      type: 'OPEN_DETAIL',
      slug: 'esread',
    });
    const storage = fakeStorage();
    saveLayout(open, storage);

    const back = loadLayout(storage)!;
    expect(back.details).toEqual(['esread']);
    expect(back.columns[2]).toEqual([ESREAD]);
  });

  it('is nothing at all on a first visit', () => {
    expect(loadLayout(fakeStorage())).toBeNull();
  });

  it('does not throw when there is no storage to use', () => {
    expect(loadLayout(null)).toBeNull();
    expect(() => saveLayout(initialWmState, null)).not.toThrow();
  });
  it('remembers whether the terminal was left open', () => {
    const opened = wmReducer(initialWmState, { type: 'OPEN_TERMINAL' });
    const storage = fakeStorage();
    saveLayout(opened, storage);
    const back = loadLayout(storage)!;

    expect(back.terminalOpen).toBe(true);
    expect(back.columns.flat()).toContain('terminal');
  });
});

describe('parseLayout', () => {
  it('refuses something that is not a layout', () => {
    expect(parseLayout('not json')).toBeNull();
    expect(parseLayout('null')).toBeNull();
    expect(parseLayout('"a string"')).toBeNull();
    expect(parseLayout('{}')).toBeNull();
  });

  it('refuses a grid with the wrong number of columns', () => {
    expect(parseLayout(stored({ columns: [[], []] as never }))).toBeNull();
  });

  it('drops a window it has never heard of', () => {
    const layout = parseLayout(
      stored({ columns: [['about', 'nonsense'], [], []] as never }),
    )!;
    expect(layout.columns.flat()).not.toContain('nonsense');
  });

  it('puts back a window the stored layout lost', () => {
    const layout = parseLayout(
      stored({ columns: [['about'], [], []] as never }),
    )!;
    expect(layout.columns.flat().sort()).toEqual(
      initialWmState.columns.flat().sort(),
    );
  });

  it('keeps a window from being in two places at once', () => {
    const layout = parseLayout(
      stored({ columns: [['about'], ['about'], []] as never }),
    )!;
    expect(layout.columns.flat().filter((id) => id === 'about')).toHaveLength(
      1,
    );
  });

  it('forgets a terminal that was left closed', () => {
    const layout = parseLayout(
      stored({ columns: [['about', 'skills', 'terminal'], [], []] as never }),
    )!;
    expect(layout.terminalOpen).toBe(false);
    expect(layout.columns.flat()).not.toContain('terminal');
  });

  it('never lets a column hold more than it should', () => {
    const layout = parseLayout(
      stored({
        columns: [
          ['about', 'skills', 'terminal', 'cv', 'projects'],
          [],
          [],
        ] as never,
      }),
    )!;
    for (const column of layout.columns) {
      expect(column.length).toBeLessThanOrEqual(3);
    }
  });

  it('forgets a project window whose project is not open', () => {
    const layout = parseLayout(
      stored({ details: [], columns: [['about'], [], [ESREAD]] as never }),
    )!;
    expect(layout.columns.flat()).not.toContain(ESREAD);
  });

  it('falls back to the default sizes when the stored ones make no sense', () => {
    const layout = parseLayout(
      stored({ columnWeights: [1, 0, -4] as never, rowWeights: 'no' as never }),
    )!;
    expect(layout.columnWeights).toEqual(initialWmState.columnWeights);
    expect(layout.rowWeights).toEqual(initialWmState.rowWeights);
  });

  it('closes a terminal that was left open with nowhere to sit', () => {
    const layout = parseLayout(
      stored({
        terminalOpen: true,
        columns: [['about', 'skills'], ['projects', 'cv'], []] as never,
        floating: {
          terminal: { pos: { x: 1, y: 2 }, size: { w: 300, h: 200 } },
        } as never,
      }),
    )!;
    expect(layout.terminalOpen).toBe(false);
    expect(layout.columns.flat()).not.toContain('terminal');
    expect(layout.floating.terminal).toBeUndefined();
    // the rest of the layout survives, only the flag was wrong
    expect(layout.columns.flat().sort()).toEqual(
      initialWmState.columns.flat().sort(),
    );
  });

  it('drops a floating window with a position it cannot use', () => {
    const layout = parseLayout(
      stored({
        terminalOpen: true,
        columns: [
          ['about', 'skills', 'terminal'],
          ['projects', 'cv'],
          [],
        ] as never,
        floating: {
          terminal: { pos: { x: 1, y: 2 }, size: { w: 300, h: 200 } },
          cv: { pos: { x: NaN, y: 2 }, size: { w: 300, h: 200 } },
          skills: { pos: { x: 1, y: 2 }, size: { w: 0, h: 200 } },
        } as never,
      }),
    )!;
    expect(layout.floating.terminal).toBeDefined();
    expect(layout.floating.cv).toBeUndefined();
    expect(layout.floating.skills).toBeUndefined();
  });
});
