import { describe, expect, it } from 'vitest';
import {
  applySeam,
  canHold,
  DEFAULT_COLUMNS,
  DEFAULT_COLUMN_WEIGHTS,
  DEFAULT_ROW_WEIGHTS,
  dropAt,
  frames,
  GRID_GAP,
  insertBefore,
  MAX_PER_COLUMN,
  reconcile,
  removeWindow,
  seams,
  spotOf,
  type Columns,
} from './grid';
import { MIN_ABOUT, MIN_WINDOW } from './drag';
import { detailId, type Size, type WindowId } from './types';

const ESREAD = detailId('esread');

const TWO: Columns = [['about', 'skills', 'terminal'], ['projects', 'cv'], []];

const THREE: Columns = [
  ['about', 'skills', 'terminal'],
  ['projects', 'cv'],
  [ESREAD],
];

function widthOf(columns: Columns, id: WindowId): number {
  return frames(columns).get(id)!.w;
}

function seamAt(id: string, container: Size) {
  return seams(
    TWO,
    DEFAULT_COLUMN_WEIGHTS,
    DEFAULT_ROW_WEIGHTS,
    container,
  ).find((s) => s.id === id)!;
}

describe('frames', () => {
  it('splits the width between the columns that hold something', () => {
    expect(widthOf(TWO, 'about')).toBeCloseTo(1 / 2);
    expect(widthOf(TWO, 'projects')).toBeCloseTo(1 / 2);
  });

  it('gives an empty column no width at all', () => {
    expect(frames(TWO).has(ESREAD)).toBe(false);
    expect(widthOf(TWO, 'about') + widthOf(TWO, 'projects')).toBeCloseTo(1);
  });

  it('makes room for the third column when a project opens', () => {
    expect(widthOf(THREE, 'about')).toBeCloseTo(1 / 3);
    expect(widthOf(THREE, ESREAD)).toBeCloseTo(1 / 3);
  });

  it('shares a column between however many windows are in it', () => {
    const f = frames(TWO);
    expect(f.get('about')!.h).toBeCloseTo(1 / 3);
    expect(f.get('projects')!.h).toBeCloseTo(1 / 2);
  });

  it('stacks a column top to bottom with no gap', () => {
    const f = frames(TWO);
    expect(f.get('about')!.y).toBeCloseTo(0);
    expect(f.get('skills')!.y).toBeCloseTo(1 / 3);
    expect(f.get('terminal')!.y).toBeCloseTo(2 / 3);
    const last = f.get('terminal')!;
    expect(last.y + last.h).toBeCloseTo(1);
  });

  it('lays out a column of one as the whole height', () => {
    expect(frames(THREE).get(ESREAD)).toMatchObject({ y: 0, h: 1 });
  });

  // a layout saved before a window had a floor, or a desktop that got shorter
  it('lifts a window a stored layout squashed under its minimum', () => {
    const container = { w: 1200, h: 900 };
    const squashed = [
      [0.1, 5, 3],
      [1, 1, 1],
      [1, 1, 1],
    ];
    const f = frames(TWO, DEFAULT_COLUMN_WEIGHTS, squashed, container);
    expect(f.get('about')!.h * container.h - GRID_GAP).toBeCloseTo(MIN_ABOUT.h);
  });

  it('pays for the lift out of the windows with room to give', () => {
    const container = { w: 1200, h: 900 };
    const squashed = [
      [0.1, 5, 3],
      [1, 1, 1],
      [1, 1, 1],
    ];
    const f = frames(TWO, DEFAULT_COLUMN_WEIGHTS, squashed, container);
    const column = ['about', 'skills', 'terminal'] as const;
    const total = column.reduce((sum, id) => sum + f.get(id)!.h, 0);
    expect(total).toBeCloseTo(1);
    // the two that gave keep their share of what is left, and stay above the floor
    expect(f.get('skills')!.h).toBeGreaterThan(f.get('terminal')!.h);
    expect(f.get('terminal')!.h * container.h - GRID_GAP).toBeGreaterThan(
      MIN_WINDOW.h,
    );
  });

  it('leaves a layout that already fits alone', () => {
    const f = frames(TWO, DEFAULT_COLUMN_WEIGHTS, DEFAULT_ROW_WEIGHTS, {
      w: 1200,
      h: 900,
    });
    expect(f.get('about')!.h).toBeCloseTo(1 / 3);
  });
});

describe('seams', () => {
  it('puts a seam between neighbouring columns and neighbouring windows', () => {
    const ids = seams(TWO).map((s) => s.id);
    expect(ids).toEqual(['col:0', 'row:0:0', 'row:0:1', 'row:1:0']);
  });

  it('adds the second column seam once the third column fills', () => {
    expect(seams(THREE).map((s) => s.id)).toContain('col:1');
  });

  it('runs a row seam only across its own column', () => {
    const row = seams(TWO).find((s) => s.id === 'row:1:0')!;
    expect(row.from).toBeCloseTo(0.5);
    expect(row.to).toBeCloseTo(1);
  });

  it('reaches as far as the whole column can give, and no further', () => {
    const row = seams(TWO).find((s) => s.id === 'row:0:0')!;
    expect(row.min).toBeGreaterThan(0);
    // past its own neighbour, but stopping with the two below it at the minimum
    expect(row.max).toBeGreaterThan(row.at + 1 / 3);
    expect(1 - row.max).toBeCloseTo(2 * 0.12);
  });

  it('holds a row open for the smallest that window may be', () => {
    const container = { w: 1200, h: 900 };
    const row = seamAt('row:0:0', container);
    // about sits above this seam, and keeps its logo and greeting whole
    expect(row.min * container.h - GRID_GAP).toBeCloseTo(MIN_ABOUT.h);
    expect(row.max).toBeGreaterThan(row.min);
  });

  it('holds a column open for the smallest a window may be', () => {
    const container = { w: 900, h: 800 };
    const col = seamAt('col:0', container);
    expect(col.min * container.w - GRID_GAP).toBeCloseTo(MIN_WINDOW.w);
  });

  it('splits evenly when the desktop cannot give everyone that much', () => {
    const row = seamAt('row:0:0', { w: 1200, h: 300 });
    expect(row.min).toBeCloseTo(1 / 3);
  });
});

describe('applySeam', () => {
  it('moves width from one column to its neighbour', () => {
    const moved = applySeam(
      TWO,
      DEFAULT_COLUMN_WEIGHTS,
      DEFAULT_ROW_WEIGHTS,
      'col:0',
      0.7,
    );
    const f = frames(TWO, moved.columnWeights, moved.rowWeights);
    expect(f.get('about')!.w).toBeCloseTo(0.7);
    expect(f.get('projects')!.w).toBeCloseTo(0.3);
  });

  it('leaves the columns it is not between alone', () => {
    const moved = applySeam(
      THREE,
      DEFAULT_COLUMN_WEIGHTS,
      DEFAULT_ROW_WEIGHTS,
      'col:0',
      0.5,
    );
    const f = frames(THREE, moved.columnWeights, moved.rowWeights);
    expect(f.get(ESREAD)!.w).toBeCloseTo(1 / 3);
  });

  it('moves height between two windows in a column', () => {
    const moved = applySeam(
      TWO,
      DEFAULT_COLUMN_WEIGHTS,
      DEFAULT_ROW_WEIGHTS,
      'row:0:0',
      0.5,
    );
    const f = frames(TWO, moved.columnWeights, moved.rowWeights);
    expect(f.get('about')!.h).toBeCloseTo(0.5);
    expect(f.get('skills')!.h).toBeCloseTo(1 / 3 + 1 / 3 - 0.5);
    // the third window in that column keeps what it had
    expect(f.get('terminal')!.h).toBeCloseTo(1 / 3);
  });

  it('refuses to squeeze a window past its minimum', () => {
    const moved = applySeam(
      TWO,
      DEFAULT_COLUMN_WEIGHTS,
      DEFAULT_ROW_WEIGHTS,
      'col:0',
      0.99,
    );
    expect(frames(TWO, moved.columnWeights).get('projects')!.w).toBeCloseTo(
      0.15,
    );
  });

  // A pixel floor only exists when there is a desktop to measure against, so the
  // cascade cases all pass one.
  const TALL: Size = { w: 1600, h: 1000 };
  const floorOf = (pixels: number, span: number) => (pixels + GRID_GAP) / span;

  // skills pinned at its floor: the seam above it has to push the one below it
  const PINNED: readonly (readonly number[])[] = [
    [1, 0.001, 1],
    [1, 1, 1],
    [1, 1, 1],
  ];

  it('pushes the next seam when its own neighbour cannot give', () => {
    const floor = floorOf(MIN_WINDOW.h, TALL.h);
    const before = frames(TWO, DEFAULT_COLUMN_WEIGHTS, PINNED, TALL);
    expect(before.get('skills')!.h).toBeCloseTo(floor);

    const moved = applySeam(
      TWO,
      DEFAULT_COLUMN_WEIGHTS,
      PINNED,
      'row:0:0',
      0.6,
      TALL,
    );
    const f = frames(TWO, moved.columnWeights, moved.rowWeights, TALL);
    // about got what it asked for, and the room came from below skills
    expect(f.get('about')!.h).toBeCloseTo(0.6);
    expect(f.get('skills')!.h).toBeCloseTo(floor);
    expect(f.get('terminal')!.h).toBeCloseTo(0.4 - floor);
  });

  it('stops when every region in the way is at its floor', () => {
    const floor = floorOf(MIN_WINDOW.h, TALL.h);
    const moved = applySeam(
      TWO,
      DEFAULT_COLUMN_WEIGHTS,
      PINNED,
      'row:0:0',
      0.95,
      TALL,
    );
    const f = frames(TWO, moved.columnWeights, moved.rowWeights, TALL);
    // both of the ones below it are down to the minimum, and no further
    expect(f.get('about')!.h).toBeCloseTo(1 - 2 * floor);
    expect(f.get('skills')!.h).toBeCloseTo(floor);
    expect(f.get('terminal')!.h).toBeCloseTo(floor);
  });

  it('cascades upwards past a window that cannot give', () => {
    const floor = floorOf(MIN_WINDOW.h, TALL.h);
    const aboutFloor = floorOf(MIN_ABOUT.h, TALL.h);
    const moved = applySeam(
      TWO,
      DEFAULT_COLUMN_WEIGHTS,
      PINNED,
      'row:0:1',
      0.25,
      TALL,
    );
    const f = frames(TWO, moved.columnWeights, moved.rowWeights, TALL);
    // skills sits right above the seam with nothing to give, so about pays for it
    expect(f.get('about')!.h).toBeCloseTo(aboutFloor);
    expect(f.get('skills')!.h).toBeCloseTo(floor);
    expect(f.get('terminal')!.h).toBeCloseTo(1 - aboutFloor - floor);
  });

  it('cascades the column axis the same way', () => {
    const floor = floorOf(MIN_WINDOW.w, TALL.w);
    const moved = applySeam(
      THREE,
      [1, 0.001, 1],
      DEFAULT_ROW_WEIGHTS,
      'col:0',
      0.6,
      TALL,
    );
    const f = frames(THREE, moved.columnWeights, moved.rowWeights, TALL);
    expect(f.get('about')!.w).toBeCloseTo(0.6);
    expect(f.get('projects')!.w).toBeCloseTo(floor);
    expect(f.get(ESREAD)!.w).toBeCloseTo(0.4 - floor);
  });

  it('ignores a seam that is not there', () => {
    const moved = applySeam(
      TWO,
      DEFAULT_COLUMN_WEIGHTS,
      DEFAULT_ROW_WEIGHTS,
      'col:9',
      0.5,
    );
    expect(moved.columnWeights).toBe(DEFAULT_COLUMN_WEIGHTS);
  });
});

describe('canHold', () => {
  it('takes any window into a column that exists', () => {
    expect(canHold(TWO, 0, ESREAD)).toBe(true);
    expect(canHold(TWO, 0, 'about')).toBe(true);
  });

  it('lets only a project open a column that is empty', () => {
    expect(canHold(TWO, 2, ESREAD)).toBe(true);
    expect(canHold(TWO, 2, 'about')).toBe(false);
  });

  it('lets anything join the third column once a project has opened it', () => {
    expect(canHold(THREE, 2, 'about')).toBe(true);
  });
});

describe('dropAt', () => {
  it('picks the column the window was let go over', () => {
    expect(dropAt(TWO, 'about', { x: 0.8, y: 0.5 }).column).toBe(1);
    expect(dropAt(TWO, 'cv', { x: 0.2, y: 0.5 }).column).toBe(1);
  });

  it('picks the place in the column from how far down it is', () => {
    const roomy: Columns = [['about', 'skills'], ['projects', 'cv'], []];
    expect(dropAt(roomy, 'cv', { x: 0.2, y: 0.05 }).index).toBe(0);
    expect(dropAt(roomy, 'cv', { x: 0.2, y: 0.95 }).index).toBe(2);
  });

  it('opens the empty column for a project dropped out past the others', () => {
    expect(dropAt(TWO, ESREAD, { x: 0.95, y: 0.5 }).column).toBe(2);
  });

  it('puts a project wherever it was dropped, not only in its own column', () => {
    expect(dropAt(TWO, ESREAD, { x: 0.6, y: 0.5 }).column).toBe(1);
  });

  it('lets an open project be moved to another column', () => {
    expect(dropAt(THREE, ESREAD, { x: 0.5, y: 0.5 }).column).toBe(1);
  });

  it('will not open the project column with something that is not a project', () => {
    expect(dropAt(TWO, 'cv', { x: 0.99, y: 0.5 }).column).not.toBe(2);
  });

  it('drops into the project column once a project has opened it', () => {
    expect(dropAt(THREE, 'cv', { x: 0.95, y: 0.5 }).column).toBe(2);
  });

  it('falls back to a column with room when the nearest one is full', () => {
    const full: Columns = [['about', 'skills', 'terminal'], ['cv'], []];
    expect(dropAt(full, 'projects', { x: 0.1, y: 0.5 }).column).toBe(1);
  });

  it('counts a window as gone from the column it is leaving', () => {
    expect(dropAt(TWO, 'terminal', { x: 0.1, y: 0.5 }).column).toBe(0);
  });

  it('counts the window itself as gone when it is already in that column', () => {
    expect(dropAt(TWO, 'about', { x: 0.2, y: 0.95 }).index).toBe(2);
  });
});

describe('insertBefore and removeWindow', () => {
  it('puts a window above the one it was dropped on', () => {
    const next = insertBefore(TWO, 'cv', 0, 'skills');
    expect(next[0]).toEqual(['about', 'cv', 'skills', 'terminal']);
    expect(next[1]).toEqual(['projects']);
  });

  it('appends when there is nothing to sit above', () => {
    expect(insertBefore(TWO, 'cv', 0, null)[0]).toEqual([
      'about',
      'skills',
      'terminal',
      'cv',
    ]);
  });

  it('takes a window out of wherever it was', () => {
    expect(removeWindow(TWO, 'skills')[0]).toEqual(['about', 'terminal']);
  });

  it('finds where a window is sitting', () => {
    expect(spotOf(TWO, 'cv')).toEqual({ column: 1, index: 1 });
    expect(spotOf(TWO, ESREAD)).toBeNull();
  });
});

describe('reconcile', () => {
  it('drops the windows that are not tiled right now', () => {
    const tiled: WindowId[] = ['about', 'skills', 'projects', 'cv'];
    expect(reconcile(TWO, tiled)).toEqual([
      ['about', 'skills'],
      ['projects', 'cv'],
      [],
    ]);
  });

  it('seats a window the columns have never heard of', () => {
    const tiled: WindowId[] = [...TWO.flat(), ESREAD];
    expect(reconcile(TWO, tiled)[2]).toEqual([ESREAD]);
  });

  it('leaves an arrangement it agrees with alone', () => {
    expect(reconcile(DEFAULT_COLUMNS, DEFAULT_COLUMNS.flat())).toEqual(
      DEFAULT_COLUMNS,
    );
  });

  it('never seats more than a column can hold', () => {
    for (const column of reconcile(TWO, TWO.flat())) {
      expect(column.length).toBeLessThanOrEqual(MAX_PER_COLUMN);
    }
  });
});
