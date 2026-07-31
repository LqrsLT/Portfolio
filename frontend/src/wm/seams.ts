import type { WindowId } from './types';

// A seam is the line two tiles meet on. Moving it is the only way to resize a tile,
// which is what keeps neighbours from ever overlapping.
export interface Seam {
  id: string;
  axis: 'x' | 'y';
  // the fraction of the container the seam sits at
  at: number;
  // how far it runs along the other axis, also in fractions
  from: number;
  to: number;
  min: number;
  max: number;
  label: string;
}

export interface Frac {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Splits = Readonly<Record<string, number>>;

// nothing may be squeezed under this, so no tile can be dragged out of existence
const MIN_BAND = 0.12;
const MIN_COLUMN = 0.2;

const BASE_TILES_SET: readonly WindowId[] = ['about', 'projects', 'skills', 'cv'];
const DETAIL_TILES_SET: readonly WindowId[] = [
  'about',
  'projects',
  'skills',
  'cv',
  'detail',
];

interface Template {
  tiles: readonly WindowId[];
  defaults: Readonly<Record<string, number>>;
  seams: (v: Record<string, number>) => Seam[];
  slots: (v: Record<string, number>) => Partial<Record<WindowId, Frac>>;
}

// Both templates share the seam names that mean the same thing, so a seam stays
// where the visitor put it when a project opens.
const TEMPLATES: readonly Template[] = [
  {
    tiles: BASE_TILES_SET,
    defaults: {
      columns: 0.5,
      'left-top': 0.42,
      'left-bottom': 0.7,
      'right-top': 0.55,
    },
    seams: (v) => [
      {
        id: 'columns',
        axis: 'x',
        at: v.columns,
        from: 0,
        to: 1,
        min: MIN_COLUMN,
        max: 1 - MIN_COLUMN,
        label: 'width of the left column',
      },
      {
        id: 'left-top',
        axis: 'y',
        at: v['left-top'],
        from: 0,
        to: v.columns,
        min: MIN_BAND,
        max: v['left-bottom'] - MIN_BAND,
        label: 'height of about',
      },
      {
        id: 'left-bottom',
        axis: 'y',
        at: v['left-bottom'],
        from: 0,
        to: v.columns,
        min: v['left-top'] + MIN_BAND,
        max: 1 - MIN_BAND,
        label: 'height of skills',
      },
      {
        id: 'right-top',
        axis: 'y',
        at: v['right-top'],
        from: v.columns,
        to: 1,
        min: MIN_BAND,
        max: 1 - MIN_BAND,
        label: 'height of projects',
      },
    ],
    slots: (v) => ({
      about: { x: 0, y: 0, w: v.columns, h: v['left-top'] },
      skills: {
        x: 0,
        y: v['left-top'],
        w: v.columns,
        h: v['left-bottom'] - v['left-top'],
      },
      terminal: {
        x: 0,
        y: v['left-bottom'],
        w: v.columns,
        h: 1 - v['left-bottom'],
      },
      projects: { x: v.columns, y: 0, w: 1 - v.columns, h: v['right-top'] },
      cv: {
        x: v.columns,
        y: v['right-top'],
        w: 1 - v.columns,
        h: 1 - v['right-top'],
      },
    }),
  },
  {
    tiles: DETAIL_TILES_SET,
    defaults: {
      'columns-1': 0.28,
      'columns-2': 0.62,
      'left-top': 0.4,
      'left-bottom': 0.7,
      'right-top': 0.6,
    },
    seams: (v) => [
      {
        id: 'columns-1',
        axis: 'x',
        at: v['columns-1'],
        from: 0,
        to: 1,
        min: MIN_BAND,
        max: v['columns-2'] - MIN_COLUMN,
        label: 'width of the left column',
      },
      {
        id: 'columns-2',
        axis: 'x',
        at: v['columns-2'],
        from: 0,
        to: 1,
        min: v['columns-1'] + MIN_COLUMN,
        max: 1 - MIN_BAND,
        label: 'width of the project list',
      },
      {
        id: 'left-top',
        axis: 'y',
        at: v['left-top'],
        from: 0,
        to: v['columns-1'],
        min: MIN_BAND,
        max: v['left-bottom'] - MIN_BAND,
        label: 'height of about',
      },
      {
        id: 'left-bottom',
        axis: 'y',
        at: v['left-bottom'],
        from: 0,
        to: v['columns-1'],
        min: v['left-top'] + MIN_BAND,
        max: 1 - MIN_BAND,
        label: 'height of skills',
      },
      {
        id: 'right-top',
        axis: 'y',
        at: v['right-top'],
        from: v['columns-2'],
        to: 1,
        min: MIN_BAND,
        max: 1 - MIN_BAND,
        label: 'height of the open project',
      },
    ],
    slots: (v) => ({
      about: { x: 0, y: 0, w: v['columns-1'], h: v['left-top'] },
      skills: {
        x: 0,
        y: v['left-top'],
        w: v['columns-1'],
        h: v['left-bottom'] - v['left-top'],
      },
      terminal: {
        x: 0,
        y: v['left-bottom'],
        w: v['columns-1'],
        h: 1 - v['left-bottom'],
      },
      projects: {
        x: v['columns-1'],
        y: 0,
        w: v['columns-2'] - v['columns-1'],
        h: 1,
      },
      detail: {
        x: v['columns-2'],
        y: 0,
        w: 1 - v['columns-2'],
        h: v['right-top'],
      },
      cv: {
        x: v['columns-2'],
        y: v['right-top'],
        w: 1 - v['columns-2'],
        h: 1 - v['right-top'],
      },
    }),
  },
];

function sameSet(a: readonly WindowId[], b: readonly WindowId[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

function templateFor(tiles: readonly WindowId[]): Template | undefined {
  return TEMPLATES.find((t) => sameSet(t.tiles, tiles));
}

// Overrides only count for seams this template actually has, and a value that
// would cross a neighbour is pulled back to where it may stand.
function values(
  template: Template,
  splits: Splits,
): Record<string, number> {
  const merged: Record<string, number> = { ...template.defaults };
  for (const id of Object.keys(template.defaults)) {
    if (splits[id] !== undefined) {
      merged[id] = splits[id];
    }
  }

  for (const seam of template.seams(merged)) {
    merged[seam.id] = clampSeam(seam, merged[seam.id]);
  }
  return merged;
}

export function clampSeam(seam: Seam, value: number): number {
  return Math.min(Math.max(value, seam.min), Math.max(seam.min, seam.max));
}

export function seamsFor(
  tiles: readonly WindowId[],
  splits: Splits = {},
): Seam[] {
  const template = templateFor(tiles);
  if (!template) {
    return [];
  }
  return template.seams(values(template, splits));
}

export function slotsFor(
  tiles: readonly WindowId[],
  splits: Splits = {},
): Partial<Record<WindowId, Frac>> | null {
  const template = templateFor(tiles);
  if (!template) {
    return null;
  }
  return template.slots(values(template, splits));
}
