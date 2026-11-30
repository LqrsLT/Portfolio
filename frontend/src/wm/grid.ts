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
  return isDetail(id) || id === 'terminal' || id === 'admin';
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

// how much a run of regions can give up before every one of them is at its floor
function slack(
  sizes: readonly number[],
  floors: readonly number[],
  from: number,
  to: number,
): number {
  let total = 0;
  for (let i = from; i < to; i += 1) {
    total += Math.max(sizes[i] - floors[i], 0);
  }
  return total;
}

// A seam sits between region `index` and the one after it. What that pair cannot
// absorb carries on to the next seam, until everything in the way is at its floor.
function cascade(
  sizes: readonly number[],
  floors: readonly number[],
  index: number,
  delta: number,
): number[] {
  const out = [...sizes];
  const forward = delta > 0;
  const step = forward ? 1 : -1;
  let left = Math.abs(delta);

  for (
    let i = forward ? index + 1 : index;
    i >= 0 && i < out.length && left > 0;
    i += step
  ) {
    const given = Math.min(left, Math.max(out[i] - floors[i], 0));
    out[i] -= given;
    left -= given;
  }
  // the region the seam is being pulled away from keeps only what was freed
  out[forward ? index : index + 1] += Math.abs(delta) - left;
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
      const columnFloors = live.map((of) => minColumn(of));
      out.push({
        id: `col:${column}`,
        axis: 'x',
        at: x + w,
        from: 0,
        to: 1,
        min: x + w - slack(widths, columnFloors, 0, n + 1),
        max: x + w + slack(widths, columnFloors, n + 1, widths.length),
        label: `width of column ${n + 1}`,
      });
    }

    const rowFloors = ids.map((id) => minRow(id));
    let y = 0;
    ids.forEach((_, i) => {
      y += heights[i];
      if (i < ids.length - 1) {
        out.push({
          id: `row:${column}:${i}`,
          axis: 'y',
          at: y,
          from: x,
          to: x + w,
          min: y - slack(heights, rowFloors, 0, i + 1),
          max: y + slack(heights, rowFloors, i + 1, heights.length),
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

// The run the seam belongs to keeps the scale it had, so a column that is empty
// today does not come back oversized next to the ones that were rewritten.
function weigh(
  sizes: readonly number[],
  weights: Weights,
  of: readonly number[],
): number[] {
  const total = of.reduce((sum, i) => sum + Math.max(weights[i] ?? 1, 0), 0);
  return sizes.map((size) => size * total);
}

// A seam drag pushes as far as the whole column or row can give, not just as far as
// its own two neighbours can.
export function applySeam(
  columns: Columns,
  columnWeights: Weights,
  rowWeights: readonly Weights[],
  seamId: string,
  at: number,
  container?: Size,
): { columnWeights: Weights; rowWeights: readonly Weights[] } {
  const seam = seams(columns, columnWeights, rowWeights, container).find(
    (s) => s.id === seamId,
  );
  if (!seam) {
    return { columnWeights, rowWeights };
  }

  const landed = clampSeam(seam, at);
  const [kind, first, row] = seamId.split(':');
  const boundary = (sizes: readonly number[], through: number) =>
    sizes.slice(0, through + 1).reduce((sum, v) => sum + v, 0);

  if (kind === 'col') {
    const live = occupied(columns);
    const n = live.indexOf(Number(first));
    const widths = columnShares(columns, columnWeights, live, container);
    const floors = live.map((column) =>
      columnFloor(columns, column, live.length, container),
    );
    const moved = weigh(
      cascade(widths, floors, n, landed - boundary(widths, n)),
      columnWeights,
      live,
    );

    const next = [...columnWeights];
    live.forEach((column, k) => {
      next[column] = moved[k];
    });
    return { columnWeights: next, rowWeights };
  }

  const column = Number(first);
  const i = Number(row);
  const ids = columns[column];
  const current = rowWeights[column] ?? [];
  const heights = rowShares(ids, current, container);
  const floors = ids.map((id) => rowFloor(id, ids.length, container));
  const nextRow = weigh(
    cascade(heights, floors, i, landed - boundary(heights, i)),
    current,
    ids.map((_, k) => k),
  );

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
