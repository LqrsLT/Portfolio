import {
  COLUMN_COUNT,
  MAX_PER_COLUMN,
  removeWindow,
  type Columns,
  type Weights,
} from '../wm/grid';
import {
  detailSlugOf,
  type Point,
  type Size,
  type WindowId,
} from '../wm/types';
import { initialWmState, type Floating, type WmState } from './wmReducer';

// Bumped when the shape below changes, so an old layout is dropped rather than
// half understood.
const KEY = 'wm.layout.v2';

export type StoredLayout = Pick<
  WmState,
  | 'columns'
  | 'columnWeights'
  | 'rowWeights'
  | 'floating'
  | 'details'
  | 'terminalOpen'
>;

// Storage is not code we wrote: it survives deploys, and a person can edit it. Every
// field is checked before it reaches the reducer.
function isFinitePositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function asWindowId(
  value: unknown,
  details: readonly string[],
  terminalOpen: boolean,
): WindowId | null {
  if (typeof value !== 'string') {
    return null;
  }
  const slug = detailSlugOf(value as WindowId);
  if (slug) {
    return details.includes(slug) ? (value as WindowId) : null;
  }
  // the terminal is only somewhere if it was left open
  if (value === 'terminal') {
    return terminalOpen ? 'terminal' : null;
  }
  return initialWmState.columns.flat().includes(value as WindowId)
    ? (value as WindowId)
    : null;
}

function asDetails(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter(
    (slug): slug is string => typeof slug === 'string' && slug.length > 0,
  );
}

function asColumns(
  value: unknown,
  details: readonly string[],
  terminalOpen: boolean,
): Columns | null {
  if (!Array.isArray(value) || value.length !== COLUMN_COUNT) {
    return null;
  }

  const seen = new Set<WindowId>();
  const columns = value.map((column) => {
    if (!Array.isArray(column)) {
      return [];
    }
    return column
      .map((id) => asWindowId(id, details, terminalOpen))
      .filter((id): id is WindowId => {
        if (!id || seen.has(id)) {
          return false;
        }
        seen.add(id);
        return true;
      })
      .slice(0, MAX_PER_COLUMN);
  });

  // anything the stored layout forgot goes back to where it starts out
  let repaired: Columns = columns;
  for (const id of initialWmState.columns.flat()) {
    if (!seen.has(id)) {
      const home = initialWmState.columns.findIndex((c) => c.includes(id));
      repaired = repaired.map((c, i) => (i === home ? [...c, id] : c));
    }
  }
  return repaired;
}

function asWeights(value: unknown, length: number): Weights | null {
  if (!Array.isArray(value) || value.length !== length) {
    return null;
  }
  return value.every(isFinitePositive) ? (value as Weights) : null;
}

function asRowWeights(value: unknown): readonly Weights[] | null {
  if (!Array.isArray(value) || value.length !== COLUMN_COUNT) {
    return null;
  }
  const rows = value.map((row) => asWeights(row, MAX_PER_COLUMN));
  return rows.every((row): row is Weights => row !== null) ? rows : null;
}

function asPoint(value: unknown): Point | null {
  const point = value as Point | undefined;
  return point &&
    typeof point.x === 'number' &&
    Number.isFinite(point.x) &&
    typeof point.y === 'number' &&
    Number.isFinite(point.y)
    ? { x: point.x, y: point.y }
    : null;
}

function asSize(value: unknown): Size | null {
  const size = value as Size | undefined;
  return size && isFinitePositive(size.w) && isFinitePositive(size.h)
    ? { w: size.w, h: size.h }
    : null;
}

function asFloating(
  value: unknown,
  details: readonly string[],
  terminalOpen: boolean,
): Partial<Record<WindowId, Floating>> {
  if (!value || typeof value !== 'object') {
    return {};
  }

  const out: Partial<Record<WindowId, Floating>> = {};
  for (const [key, held] of Object.entries(value)) {
    const id = asWindowId(key, details, terminalOpen);
    const pos = asPoint((held as Floating | undefined)?.pos);
    const size = asSize((held as Floating | undefined)?.size);
    if (id && pos && size) {
      out[id] = { pos, size };
    }
  }
  return out;
}

export function parseLayout(raw: string): StoredLayout | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    // a layout we cannot read is a layout we do not use
    return null;
  }
  if (!value || typeof value !== 'object') {
    return null;
  }

  const stored = value as Record<string, unknown>;
  const details = asDetails(stored.details);
  const storedTerminalOpen = stored.terminalOpen === true;
  const columns = asColumns(stored.columns, details, storedTerminalOpen);
  if (!columns) {
    return null;
  }

  // a project that was open but is no longer listed leaves the columns with it
  let cleaned = columns;
  for (const id of columns.flat()) {
    const slug = detailSlugOf(id);
    if (slug && !details.includes(slug)) {
      cleaned = removeWindow(cleaned, id);
    }
  }

  // an open terminal always sits in a column, so a flag with no seat behind it comes
  // back closed. The rest of the layout is still good, only the flag was wrong.
  const terminalOpen =
    storedTerminalOpen && cleaned.flat().includes('terminal');

  return {
    details,
    terminalOpen,
    columns: cleaned,
    columnWeights:
      asWeights(stored.columnWeights, COLUMN_COUNT) ??
      initialWmState.columnWeights,
    rowWeights: asRowWeights(stored.rowWeights) ?? initialWmState.rowWeights,
    floating: asFloating(stored.floating, details, terminalOpen),
  };
}

export function loadLayout(
  storage: Storage | null = safeStorage(),
): StoredLayout | null {
  const raw = storage?.getItem(KEY);
  return raw ? parseLayout(raw) : null;
}

export function saveLayout(
  state: WmState,
  storage: Storage | null = safeStorage(),
): void {
  const layout: StoredLayout = {
    details: state.details,
    terminalOpen: state.terminalOpen,
    columns: state.columns,
    columnWeights: state.columnWeights,
    rowWeights: state.rowWeights,
    floating: state.floating,
  };

  try {
    storage?.setItem(KEY, JSON.stringify(layout));
  } catch {
    // a full or blocked store costs the visitor their layout, not their visit
    return;
  }
}

// Private windows and blocked storage throw on access, not on use.
export function safeStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}
