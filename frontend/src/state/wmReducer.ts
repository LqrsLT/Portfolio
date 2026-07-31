import { BASE_TILES } from '../wm/layout';
import type { Point, WindowId, WorkspaceId } from '../wm/types';

export interface WmState {
  detailSlug: string | null;
  focused: WindowId;
  workspace: WorkspaceId;
  terminalOpen: boolean;
  // null until the desktop has placed it, so the default can depend on the
  // container size the reducer knows nothing about
  terminalPos: Point | null;
}

export type WmAction =
  | { type: 'OPEN_DETAIL'; slug: string }
  | { type: 'CLOSE_DETAIL' }
  | { type: 'FOCUS'; id: WindowId }
  | { type: 'SET_WORKSPACE'; ws: WorkspaceId }
  | { type: 'OPEN_TERMINAL' }
  | { type: 'CLOSE_TERMINAL' }
  | { type: 'MOVE_TERMINAL'; pos: Point };

export const initialWmState: WmState = {
  detailSlug: null,
  focused: 'about',
  workspace: 1,
  terminalOpen: true,
  terminalPos: null,
};

export function visibleTiles(state: WmState): readonly WindowId[] {
  return state.detailSlug
    ? ['about', 'projects', 'detail', 'skills', 'cv']
    : BASE_TILES;
}

function isFocusable(state: WmState, id: WindowId): boolean {
  if (id === 'terminal') {
    return state.terminalOpen;
  }
  return visibleTiles(state).includes(id);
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
    case 'OPEN_TERMINAL':
      return { ...state, terminalOpen: true, focused: 'terminal' };
    case 'CLOSE_TERMINAL':
      // only take focus away if the terminal was the thing holding it
      return {
        ...state,
        terminalOpen: false,
        focused: state.focused === 'terminal' ? 'about' : state.focused,
      };
    case 'MOVE_TERMINAL':
      return { ...state, terminalPos: action.pos };
  }
}
