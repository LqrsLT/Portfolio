import { BASE_TILES } from '../wm/layout';
import type { Splits } from '../wm/seams';
import type { Point, Size, WindowId, WorkspaceId } from '../wm/types';

export interface WmState {
  detailSlug: string | null;
  focused: WindowId;
  workspace: WorkspaceId;
  // null until the desktop has placed it, so the default can depend on the
  // container size the reducer knows nothing about
  terminalPos: Point | null;
  terminalSize: Size | null;
  // seam id to fraction, empty meaning the template's own proportions
  splits: Splits;
}

export type WmAction =
  | { type: 'OPEN_DETAIL'; slug: string }
  | { type: 'CLOSE_DETAIL' }
  | { type: 'FOCUS'; id: WindowId }
  | { type: 'SET_WORKSPACE'; ws: WorkspaceId }
  | { type: 'MOVE_TERMINAL'; pos: Point }
  | { type: 'RESIZE_TERMINAL'; size: Size }
  | { type: 'RESIZE_SEAM'; id: string; at: number };

export const initialWmState: WmState = {
  detailSlug: null,
  focused: 'about',
  workspace: 1,
  terminalPos: null,
  terminalSize: null,
  splits: {},
};

export function visibleTiles(state: WmState): readonly WindowId[] {
  return state.detailSlug
    ? ['about', 'projects', 'detail', 'skills', 'cv']
    : BASE_TILES;
}

function isFocusable(state: WmState, id: WindowId): boolean {
  return id === 'terminal' || visibleTiles(state).includes(id);
}

export function wmReducer(state: WmState, action: WmAction): WmState {
  switch (action.type) {
    case 'OPEN_DETAIL':
      return { ...state, detailSlug: action.slug, focused: 'detail' };
    case 'CLOSE_DETAIL':
      return { ...state, detailSlug: null, focused: 'projects' };
    case 'FOCUS':
      if (!isFocusable(state, action.id)) {
        return state;
      }
      return { ...state, focused: action.id };
    case 'SET_WORKSPACE':
      return { ...state, workspace: action.ws };
    case 'MOVE_TERMINAL':
      return { ...state, terminalPos: action.pos };
    case 'RESIZE_TERMINAL':
      return { ...state, terminalSize: action.size };
    case 'RESIZE_SEAM':
      // the seam core does the clamping, this only records where it landed
      return { ...state, splits: { ...state.splits, [action.id]: action.at } };
  }
}
