import { windowKind, type WindowId, type WindowKind } from './types';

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

// Slots are places, windows are what sits in them. Two windows swap by trading
// slots, so the grid itself never changes shape.
export type SlotId = string;

export type Splits = Readonly<Record<string, number>>;
export type Placement = Readonly<Record<SlotId, WindowId>>;

// nothing may be squeezed under this, so no tile can be dragged out of existence
const MIN_BAND = 0.12;
const MIN_COLUMN = 0.2;

export const BASE_WINDOWS: readonly WindowId[] = [
  'about',
  'projects',
  'skills',
  'cv',
  'terminal',
];

interface Template {
  // the grid grows a column once a project is open
  hasDetail: boolean;
  defaults: Readonly<Record<string, number>>;
  slots: readonly SlotId[];
  // which kind of window sits where until someone rearranges it
  home: Readonly<Record<SlotId, WindowKind>>;
  seams: (v: Record<string, number>) => Seam[];
  frames: (v: Record<string, number>) => Record<SlotId, Frac>;
}

// Slot ids are shared between the templates, so a rearrangement survives a project
// opening and closing.
const TEMPLATES: readonly Template[] = [
  {
    hasDetail: false,
    defaults: {
      columns: 0.5,
      'left-top': 0.42,
      'left-bottom': 0.7,
      'right-top': 0.55,
    },
    slots: ['l1', 'l2', 'l3', 'r1', 'r2'],
    home: {
      l1: 'about',
      l2: 'skills',
      l3: 'terminal',
      r1: 'projects',
      r2: 'cv',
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
        label: 'height of the top left window',
      },
      {
        id: 'left-bottom',
        axis: 'y',
        at: v['left-bottom'],
        from: 0,
        to: v.columns,
        min: v['left-top'] + MIN_BAND,
        max: 1 - MIN_BAND,
        label: 'height of the middle left window',
      },
      {
        id: 'right-top',
        axis: 'y',
        at: v['right-top'],
        from: v.columns,
        to: 1,
        min: MIN_BAND,
        max: 1 - MIN_BAND,
        label: 'height of the top right window',
      },
    ],
    frames: (v) => ({
      l1: { x: 0, y: 0, w: v.columns, h: v['left-top'] },
      l2: {
        x: 0,
        y: v['left-top'],
        w: v.columns,
        h: v['left-bottom'] - v['left-top'],
      },
      l3: {
        x: 0,
        y: v['left-bottom'],
        w: v.columns,
        h: 1 - v['left-bottom'],
      },
      r1: { x: v.columns, y: 0, w: 1 - v.columns, h: v['right-top'] },
      r2: {
        x: v.columns,
        y: v['right-top'],
        w: 1 - v.columns,
        h: 1 - v['right-top'],
      },
    }),
  },
  {
    hasDetail: true,
    defaults: {
      'columns-1': 0.28,
      'columns-2': 0.62,
      'left-top': 0.4,
      'left-bottom': 0.7,
      'right-top': 0.6,
    },
    slots: ['l1', 'l2', 'l3', 'm1', 'r1', 'r2'],
    home: {
      l1: 'about',
      l2: 'skills',
      l3: 'terminal',
      m1: 'projects',
      r1: 'detail',
      r2: 'cv',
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
        label: 'width of the middle column',
      },
      {
        id: 'left-top',
        axis: 'y',
        at: v['left-top'],
        from: 0,
        to: v['columns-1'],
        min: MIN_BAND,
        max: v['left-bottom'] - MIN_BAND,
        label: 'height of the top left window',
      },
      {
        id: 'left-bottom',
        axis: 'y',
        at: v['left-bottom'],
        from: 0,
        to: v['columns-1'],
        min: v['left-top'] + MIN_BAND,
        max: 1 - MIN_BAND,
        label: 'height of the middle left window',
      },
      {
        id: 'right-top',
        axis: 'y',
        at: v['right-top'],
        from: v['columns-2'],
        to: 1,
        min: MIN_BAND,
        max: 1 - MIN_BAND,
        label: 'height of the top right window',
      },
    ],
    frames: (v) => ({
      l1: { x: 0, y: 0, w: v['columns-1'], h: v['left-top'] },
      l2: {
        x: 0,
        y: v['left-top'],
        w: v['columns-1'],
        h: v['left-bottom'] - v['left-top'],
      },
      l3: {
        x: 0,
        y: v['left-bottom'],
        w: v['columns-1'],
        h: 1 - v['left-bottom'],
      },
      m1: {
        x: v['columns-1'],
        y: 0,
        w: v['columns-2'] - v['columns-1'],
        h: 1,
      },
      r1: {
        x: v['columns-2'],
        y: 0,
        w: 1 - v['columns-2'],
        h: v['right-top'],
      },
      r2: {
        x: v['columns-2'],
        y: v['right-top'],
        w: 1 - v['columns-2'],
        h: 1 - v['right-top'],
      },
    }),
  },
];

// The layout only changes shape for the first open project. Any further ones are
// floating by definition, so they need no slot of their own.
function templateFor(windows: readonly WindowId[]): Template | undefined {
  const hasDetail = windows.some((id) => windowKind(id) === 'detail');
  return TEMPLATES.find((t) => t.hasDetail === hasDetail);
}

export function clampSeam(seam: Seam, value: number): number {
  return Math.min(Math.max(value, seam.min), Math.max(seam.min, seam.max));
}

// Overrides only count for seams this template has, and a value that would cross a
// neighbour is pulled back to where it may stand.
function values(template: Template, splits: Splits): Record<string, number> {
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

export function seamsFor(
  windows: readonly WindowId[],
  splits: Splits = {},
): Seam[] {
  const template = templateFor(windows);
  if (!template) {
    return [];
  }
  return template.seams(values(template, splits));
}

export function framesFor(
  windows: readonly WindowId[],
  splits: Splits = {},
): Record<SlotId, Frac> | null {
  const template = templateFor(windows);
  if (!template) {
    return null;
  }
  return template.frames(values(template, splits));
}

export function slotsFor(windows: readonly WindowId[]): readonly SlotId[] {
  return templateFor(windows)?.slots ?? [];
}

// Who goes where: the placement first, then each slot's default, then leftovers into
// whatever is free, so a stale placement can never lose a window.
export function assignSlots(
  windows: readonly WindowId[],
  tiled: readonly WindowId[],
  placement: Placement = {},
): Record<SlotId, WindowId> {
  const template = templateFor(windows);
  if (!template) {
    return {};
  }

  const seated: Record<SlotId, WindowId> = {};
  const taken = new Set<WindowId>();

  const seat = (slot: SlotId, id: WindowId | undefined) => {
    if (!id || seated[slot] || taken.has(id) || !tiled.includes(id)) {
      return;
    }
    seated[slot] = id;
    taken.add(id);
  };

  for (const slot of template.slots) {
    seat(slot, placement[slot]);
  }
  for (const slot of template.slots) {
    // by kind, because a project window's id is whichever project it shows
    seat(
      slot,
      tiled.find((id) => windowKind(id) === template.home[slot]),
    );
  }

  const leftovers = tiled.filter((id) => !taken.has(id));
  for (const slot of template.slots) {
    if (!seated[slot] && leftovers.length > 0) {
      seat(slot, leftovers.shift());
    }
  }
  return seated;
}
