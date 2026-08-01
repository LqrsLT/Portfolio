import { minWindow } from './drag';
import { windowKind, type Size, type WindowId } from './types';

// Three columns of at most three windows. Everything else about the layout is
// derived from what is actually in them.
export const COLUMN_COUNT = 3;
export const MAX_PER_COLUMN = 3;

// the column a project opens into, though it can be moved anywhere afterwards
export const DETAIL_COLUMN = 2;

// as many projects as a column could hold, so they always have somewhere to go
export const MAX_PROJECTS = 3;

// the gap the grid leaves around every tile
export const GRID_GAP = 16;

const MIN_COLUMN = 0.15;
const MIN_ROW = 0.12;

export type Columns = readonly (readonly WindowId[])[];
export type Weights = readonly number[];

export interface Frac {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Seam {
  id: string;
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
  min: number;
  max: number;
  label: string;
}

export interface Spot {
  column: number;
  index: number;
}

export const DEFAULT_COLUMNS: Columns = [
  ['about', 'skills'],
  ['projects', 'cv'],
  [],
];

export const DEFAULT_COLUMN_WEIGHTS: Weights = [1, 1, 1];

export const DEFAULT_ROW_WEIGHTS: readonly Weights[] = [
  [1, 1, 1],
  [1, 1, 1],
  [1, 1, 1],
];

function isDetail(id: WindowId): boolean {
  return windowKind(id) === 'detail';
}

// a window that arrives on demand rather than with the page, so it may start a column
function opensColumn(id: WindowId): boolean {
  return isDetail(id) || id === 'terminal';
}

// Any window may sit in any column that exists. Only a window someone opened brings
// a new column into being, so an empty one takes nothing that was there from the off.
export function canHold(
  columns: Columns,
  column: number,
  id: WindowId,
): boolean {
  return columns[column].length > 0 || opensColumn(id);
}

function roomIn(columns: Columns, column: number, id: WindowId): boolean {
  const held = columns[column].filter((w) => w !== id).length;
  return canHold(columns, column, id) && held < MAX_PER_COLUMN;
}

// Where a window goes when nobody dropped it anywhere: its own column if that has
// room, otherwise the first one that does.
export function seatIn(
  columns: Columns,
  id: WindowId,
  preferred: number,
): number {
  if (roomIn(columns, preferred, id)) {
    return preferred;
  }
  return columns.findIndex((_, i) => roomIn(columns, i, id));
}

function occupied(columns: Columns): number[] {
  return columns.flatMap((c, i) => (c.length > 0 ? [i] : []));
}

// Weights are relative, so a column keeps its share when a neighbour comes or goes.
function shares(weights: Weights, of: readonly number[]): number[] {
  const total = of.reduce((sum, i) => sum + Math.max(weights[i] ?? 1, 0), 0);
  if (total <= 0) {
    return of.map(() => 1 / Math.max(of.length, 1));
  }
  return of.map((i) => Math.max(weights[i] ?? 1, 0) / total);
}

// The smallest a window may be, as the smallest share of the desktop its row or
// column may keep. No desktop to measure against leaves the proportional floor.
function floorShare(
  pixels: number,
  span: number | undefined,
  count: number,
  proportional: number,
): number {
  if (!span || span <= 0) {
    return proportional;
  }
  // a desktop too small to give everyone that much splits evenly instead
  const wanted = Math.min((pixels + GRID_GAP) / span, 1 / Math.max(count, 1));
  return Math.max(proportional, wanted);
}

// Lift whatever sits under its floor and take the difference from the ones with
// room to give, so the shares still add up to the whole desktop.
function withFloors(
  raw: readonly number[],
  floors: readonly number[],
): number[] {
  const held = raw.map(() => false);
  let out = [...raw];

  for (let pass = 0; pass < raw.length; pass += 1) {
    const short = out.findIndex((share, i) => !held[i] && share < floors[i]);
    if (short === -1) {
      break;
    }
    held[short] = true;

    const taken = held.reduce((sum, at, i) => (at ? sum + floors[i] : sum), 0);
    const loose = raw.reduce(
      (sum, share, i) => (held[i] ? sum : sum + share),
      0,
    );
    const room = Math.max(1 - taken, 0);
    const giving = held.filter((at) => !at).length;
    out = out.map((_, i) => {
      if (held[i]) {
        return floors[i];
      }
      return loose > 0 ? (raw[i] / loose) * room : room / giving;
    });
  }
  return out;
}

// a column is as wide as the widest floor in it, a row answers to its own window
function columnFloor(
  columns: Columns,
  column: number,
  count: number,
  container?: Size,
): number {
  return floorShare(
    Math.max(...columns[column].map((id) => minWindow(id).w)),
    container?.w,
    count,
    MIN_COLUMN,
  );
}

function rowFloor(id: WindowId, count: number, container?: Size): number {
  return floorShare(minWindow(id).h, container?.h, count, MIN_ROW);
}

// A window minimum is pixels, so only a grid with a desktop under it can hold to
// one. Shares worked out on their own stay proportional.
function columnShares(
  columns: Columns,
  columnWeights: Weights,
  live: readonly number[],
  container?: Size,
): number[] {
  const raw = shares(columnWeights, live);
  if (!container) {
    return raw;
  }
  return withFloors(
    raw,
    live.map((column) => columnFloor(columns, column, live.length, container)),
  );
}

function rowShares(
  ids: readonly WindowId[],
  weights: Weights,
  container?: Size,
): number[] {
  const raw = shares(
    weights,
    ids.map((_, i) => i),
  );
  if (!container) {
    return raw;
  }
  return withFloors(
    raw,
    ids.map((id) => rowFloor(id, ids.length, container)),
  );
}

export function frames(
  columns: Columns,
  columnWeights: Weights = DEFAULT_COLUMN_WEIGHTS,
  rowWeights: readonly Weights[] = DEFAULT_ROW_WEIGHTS,
  container?: Size,
): Map<WindowId, Frac> {
  const out = new Map<WindowId, Frac>();
  const live = occupied(columns);
  const widths = columnShares(columns, columnWeights, live, container);

  let x = 0;
  live.forEach((column, n) => {
    const w = widths[n];
    const ids = columns[column];
    const heights = rowShares(ids, rowWeights[column] ?? [], container);

    let y = 0;
    ids.forEach((id, i) => {
      out.set(id, { x, y, w, h: heights[i] });
      y += heights[i];
    });
    x += w;
  });
  return out;
}

export function seams(
  columns: Columns,
  columnWeights: Weights = DEFAULT_COLUMN_WEIGHTS,
  rowWeights: readonly Weights[] = DEFAULT_ROW_WEIGHTS,
  container?: Size,
): Seam[] {
  const out: Seam[] = [];
  const live = occupied(columns);
  // the same shares the tiles are laid out with, so a handle sits on its own edge
  const widths = columnShares(columns, columnWeights, live, container);

  let x = 0;
  live.forEach((column, n) => {
    const w = widths[n];
    const ids = columns[column];
    const heights = rowShares(ids, rowWeights[column] ?? [], container);
    const minColumn = (of: number) =>
      columnFloor(columns, of, live.length, container);
    const minRow = (id: WindowId) => rowFloor(id, ids.length, container);

    // between this column and the next one that has anything in it
    if (n < live.length - 1) {
      const pair = w + widths[n + 1];
      out.push({
        id: `col:${column}`,
        axis: 'x',
        at: x + w,
        from: 0,
        to: 1,
        min: x + minColumn(column),
        max: x + pair - minColumn(live[n + 1]),
        label: `width of column ${n + 1}`,
      });
    }

    let y = 0;
    ids.forEach((id, i) => {
      y += heights[i];
      if (i < ids.length - 1) {
        out.push({
          id: `row:${column}:${i}`,
          axis: 'y',
          at: y,
          from: x,
          to: x + w,
          min: y - heights[i] + minRow(id),
          max: y + heights[i + 1] - minRow(ids[i + 1]),
          label: `height of window ${i + 1} in column ${n + 1}`,
        });
      }
    });
    x += w;
  });
  return out;
}

export function clampSeam(seam: Seam, value: number): number {
  return Math.min(Math.max(value, seam.min), Math.max(seam.min, seam.max));
}

// A seam drag moves weight between its two neighbours and leaves the total alone,
// so no window outside the pair changes size.
export function applySeam(
  columns: Columns,
  columnWeights: Weights,
  rowWeights: readonly Weights[],
  seamId: string,
  at: number,
): { columnWeights: Weights; rowWeights: readonly Weights[] } {
  const seam = seams(columns, columnWeights, rowWeights).find(
    (s) => s.id === seamId,
  );
  if (!seam) {
    return { columnWeights, rowWeights };
  }

  const landed = clampSeam(seam, at);
  const [kind, first, row] = seamId.split(':');

  if (kind === 'col') {
    const live = occupied(columns);
    const n = live.indexOf(Number(first));
    const widths = shares(columnWeights, live);
    const start = widths.slice(0, n).reduce((sum, v) => sum + v, 0);
    const pair = widths[n] + widths[n + 1];
    const share = (landed - start) / pair;

    const a = Number(first);
    const b = live[n + 1];
    const total = (columnWeights[a] ?? 1) + (columnWeights[b] ?? 1);
    const next = [...columnWeights];
    next[a] = total * share;
    next[b] = total * (1 - share);
    return { columnWeights: next, rowWeights };
  }

  const column = Number(first);
  const i = Number(row);
  const ids = columns[column];
  const heights = shares(
    rowWeights[column] ?? [],
    ids.map((_, k) => k),
  );
  const start = heights.slice(0, i).reduce((sum, v) => sum + v, 0);
  const pair = heights[i] + heights[i + 1];
  const share = (landed - start) / pair;

  const current = rowWeights[column] ?? [];
  const total = (current[i] ?? 1) + (current[i + 1] ?? 1);
  const nextRow = [...current];
  nextRow[i] = total * share;
  nextRow[i + 1] = total * (1 - share);

  const next = rowWeights.map((w, k) => (k === column ? nextRow : w));
  return { columnWeights, rowWeights: next };
}

// Where a floating window would land: the column its middle is nearest to, and how
// far down that column it belongs.
export function dropAt(
  columns: Columns,
  id: WindowId,
  centre: { x: number; y: number },
  columnWeights: Weights = DEFAULT_COLUMN_WEIGHTS,
): Spot {
  const wanted = columns
    .map((_, i) => i)
    .filter((i) => canHold(columns, i, id));
  const allowed = wanted.filter((i) => roomIn(columns, i, id));

  const live = occupied(columns);
  const widths = shares(columnWeights, live);
  const middles = new Map<number, number>();
  let x = 0;
  live.forEach((column, n) => {
    middles.set(column, x + widths[n] / 2);
    x += widths[n];
  });

  // an empty column has no width to aim at, so it counts as the far edge
  const distance = (column: number) =>
    Math.abs((middles.get(column) ?? 1) - centre.x);

  const nearest = (of: readonly number[]) =>
    [...of].sort((a, b) => distance(a) - distance(b))[0];
  const target = nearest(wanted) ?? DETAIL_COLUMN;
  const column = roomIn(columns, target, id)
    ? target
    : (nearest(allowed) ?? target);

  const ids = columns[column].filter((w) => w !== id);
  const index = Math.min(
    Math.round(centre.y * (ids.length + 1) - 0.5),
    ids.length,
  );
  return { column, index: Math.max(index, 0) };
}

export function removeWindow(columns: Columns, id: WindowId): Columns {
  return columns.map((c) => c.filter((w) => w !== id));
}

export function insertWindow(
  columns: Columns,
  id: WindowId,
  spot: Spot,
): Columns {
  const without = removeWindow(columns, id);
  return without.map((c, i) => {
    if (i !== spot.column) {
      return c;
    }
    const next = [...c];
    next.splice(Math.min(spot.index, next.length), 0, id);
    return next;
  });
}

// The stored columns still hold the windows that are floating, so a spot worked out
// against the visible ones is placed by its neighbour rather than by its number.
export function insertBefore(
  columns: Columns,
  id: WindowId,
  column: number,
  neighbour: WindowId | null,
): Columns {
  const without = removeWindow(columns, id);
  const at = neighbour ? without[column].indexOf(neighbour) : -1;
  return insertWindow(without, id, {
    column,
    index: at === -1 ? without[column].length : at,
  });
}

// The columns hold the arrangement, which outlives any one window. Reconciling
// against what is tiled right now means a new window is never lost.
export function reconcile(
  columns: Columns,
  tiled: readonly WindowId[],
): Columns {
  const kept = columns.map((c) => c.filter((id) => tiled.includes(id)));
  const seated = new Set(kept.flat());

  for (const id of tiled) {
    if (seated.has(id)) {
      continue;
    }
    const target = seatIn(kept, id, isDetail(id) ? DETAIL_COLUMN : 0);
    if (target !== -1) {
      kept[target] = [...kept[target], id];
      seated.add(id);
    }
  }
  return kept;
}

export function spotOf(columns: Columns, id: WindowId): Spot | null {
  for (let column = 0; column < columns.length; column += 1) {
    const index = columns[column].indexOf(id);
    if (index !== -1) {
      return { column, index };
    }
  }
  return null;
}
