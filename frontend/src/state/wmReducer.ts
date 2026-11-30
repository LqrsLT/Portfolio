import {
  applySeam,
  DEFAULT_COLUMNS,
  DEFAULT_COLUMN_WEIGHTS,
  DEFAULT_ROW_WEIGHTS,
  DETAIL_COLUMN,
  insertBefore,
  MAX_PROJECTS,
  reconcile,
  removeWindow,
  seatIn,
  type Columns,
  type Weights,
} from '../wm/grid';
import {
  detailId,
  detailSlugOf,
  type Point,
  type Size,
  type WindowId,
} from '../wm/types';
import type { WorkspaceId } from '../wm/types';

// A window that was popped out of the grid keeps its own position and size. Its
// place in the columns is left alone, so putting it back is where it used to be.
export interface Floating {
  pos: Point;
  size: Size;
}

export interface WmState {
  // open project slugs, in the order they were opened
  details: readonly string[];
  adminOpen: boolean;
  terminalOpen: boolean;
  focused: WindowId;
  workspace: WorkspaceId;
  columns: Columns;
  columnWeights: Weights;
  rowWeights: readonly Weights[];
  floating: Partial<Record<WindowId, Floating>>;
}

export type WmAction =
  | { type: 'OPEN_DETAIL'; slug: string }
  | { type: 'CLOSE_DETAIL'; slug?: string }
  | { type: 'OPEN_ADMIN' }
  | { type: 'CLOSE_ADMIN' }
  | { type: 'OPEN_TERMINAL' }
  | { type: 'CLOSE_TERMINAL' }
  | { type: 'FOCUS'; id: WindowId }
  | { type: 'SET_WORKSPACE'; ws: WorkspaceId }
  | { type: 'RESIZE_SEAM'; id: string; at: number; container?: Size }
  | { type: 'FLOAT_WINDOW'; id: WindowId; pos: Point; size: Size }
  | {
      type: 'TILE_WINDOW';
      id: WindowId;
      column: number;
      neighbour: WindowId | null;
    }
  | { type: 'MOVE_WINDOW'; id: WindowId; pos: Point }
  | { type: 'RESIZE_WINDOW'; id: WindowId; size: Size };

export const initialWmState: WmState = {
  details: [],
  adminOpen: false,
  terminalOpen: false,
  focused: 'about',
  workspace: 1,
  columns: DEFAULT_COLUMNS,
  columnWeights: DEFAULT_COLUMN_WEIGHTS,
  rowWeights: DEFAULT_ROW_WEIGHTS,
  floating: {},
};

// Everything on workspace 1, in an order that never changes. Where a window sits is
// the columns' business, and re-ordering here would replay its opening animation.
const ORDER: readonly WindowId[] = [
  'about',
  'projects',
  'skills',
  'cv',
  'terminal',
];

export function visibleWindows(state: WmState): readonly WindowId[] {
  const fixed = ORDER.filter((id) => id !== 'terminal' || state.terminalOpen);
  // admin is not part of the desk, it arrives when it is asked for
  const admin: readonly WindowId[] = state.adminOpen ? ['admin'] : [];
  return [...fixed, ...admin, ...state.details.map(detailId)];
}

// The phone stack: projects open right under the list they were tapped in, newest
// first, so the result lands next to the tap instead of below the cv.
export function stackedWindows(state: WmState): readonly WindowId[] {
  const details = state.details.map(detailId).reverse();
  return visibleWindows(state)
    .filter((id) => !details.includes(id))
    .flatMap((id) => (id === 'projects' ? [id, ...details] : [id]));
}

export function tiledWindows(state: WmState): readonly WindowId[] {
  return visibleWindows(state).filter((id) => !state.floating[id]);
}

// What the grid actually draws: the arrangement, minus whatever is floating.
export function tiledColumns(state: WmState): Columns {
  return reconcile(state.columns, tiledWindows(state));
}

// The project the url points at: the one being looked at, or failing that the last
// one opened. Every other open project is a side by side comparison.
export function currentDetail(state: WmState): string | null {
  const focused = detailSlugOf(state.focused);
  return focused ?? state.details.at(-1) ?? null;
}

function withoutWindow(
  floating: WmState['floating'],
  id: WindowId,
): WmState['floating'] {
  const next = { ...floating };
  delete next[id];
  return next;
}

function closeDetail(state: WmState, slug: string): WmState {
  const id = detailId(slug);
  return {
    ...state,
    details: state.details.filter((s) => s !== slug),
    focused: state.focused === id ? 'projects' : state.focused,
    columns: removeWindow(state.columns, id),
    floating: withoutWindow(state.floating, id),
  };
}

export function wmReducer(state: WmState, action: WmAction): WmState {
  switch (action.type) {
    case 'OPEN_DETAIL': {
      const id = detailId(action.slug);
      if (state.details.includes(action.slug)) {
        return { ...state, focused: id };
      }

      // room is made by dropping the project that has been open the longest
      const kept =
        state.details.length >= MAX_PROJECTS
          ? closeDetail(state, state.details[0])
          : state;
      const column = seatIn(kept.columns, id, DETAIL_COLUMN);
      return {
        ...kept,
        details: [...kept.details, action.slug],
        columns:
          column === -1
            ? kept.columns
            : insertBefore(kept.columns, id, column, null),
        focused: id,
      };
    }
    case 'CLOSE_DETAIL': {
      const slug = action.slug ?? currentDetail(state);
      return slug ? closeDetail(state, slug) : state;
    }
    case 'OPEN_ADMIN': {
      if (state.adminOpen) {
        return { ...state, focused: 'admin' };
      }
      const column = seatIn(state.columns, 'admin', DETAIL_COLUMN);
      return {
        ...state,
        adminOpen: true,
        columns:
          column === -1
            ? state.columns
            : insertBefore(state.columns, 'admin', column, null),
        focused: 'admin',
      };
    }
    case 'CLOSE_ADMIN':
      return {
        ...state,
        adminOpen: false,
        focused: state.focused === 'admin' ? 'about' : state.focused,
        columns: removeWindow(state.columns, 'admin'),
        floating: withoutWindow(state.floating, 'admin'),
      };
    case 'OPEN_TERMINAL': {
      if (state.terminalOpen) {
        return { ...state, focused: 'terminal' };
      }
      // the first column with a free seat, the next one when that is full
      const column = seatIn(state.columns, 'terminal', 0);
      return {
        ...state,
        terminalOpen: true,
        columns:
          column === -1
            ? state.columns
            : insertBefore(state.columns, 'terminal', column, null),
        focused: 'terminal',
      };
    }
    case 'CLOSE_TERMINAL':
      return {
        ...state,
        terminalOpen: false,
        focused: state.focused === 'terminal' ? 'about' : state.focused,
        columns: removeWindow(state.columns, 'terminal'),
        floating: withoutWindow(state.floating, 'terminal'),
      };
    case 'FOCUS':
      if (!visibleWindows(state).includes(action.id)) {
        return state;
      }
      return { ...state, focused: action.id };
    case 'SET_WORKSPACE':
      return { ...state, workspace: action.ws };
    case 'RESIZE_SEAM': {
      const moved = applySeam(
        tiledColumns(state),
        state.columnWeights,
        state.rowWeights,
        action.id,
        action.at,
        action.container,
      );
      return { ...state, ...moved };
    }
    case 'FLOAT_WINDOW':
      return {
        ...state,
        focused: action.id,
        floating: {
          ...state.floating,
          [action.id]: { pos: action.pos, size: action.size },
        },
      };
    case 'TILE_WINDOW':
      return {
        ...state,
        focused: action.id,
        columns: insertBefore(
          state.columns,
          action.id,
          action.column,
          action.neighbour,
        ),
        floating: withoutWindow(state.floating, action.id),
      };
    case 'MOVE_WINDOW': {
      const current = state.floating[action.id];
      if (!current) {
        return state;
      }
      return {
        ...state,
        floating: {
          ...state.floating,
          [action.id]: { ...current, pos: action.pos },
        },
      };
    }
    case 'RESIZE_WINDOW': {
      const current = state.floating[action.id];
      if (!current) {
        return state;
      }
      return {
        ...state,
        floating: {
          ...state.floating,
          [action.id]: { ...current, size: action.size },
        },
      };
    }
  }
}
