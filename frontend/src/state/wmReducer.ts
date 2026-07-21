import { BASE_TILES } from '../wm/layout';
import type { WindowId, WorkspaceId } from '../wm/types';

export interface WmState {
  detailSlug: string | null;
  focused: WindowId;
  workspace: WorkspaceId;
}

export type WmAction =
  | { type: 'OPEN_DETAIL'; slug: string }
  | { type: 'CLOSE_DETAIL' }
  | { type: 'FOCUS'; id: WindowId }
  | { type: 'SET_WORKSPACE'; ws: WorkspaceId };

export const initialWmState: WmState = {
  detailSlug: null,
  focused: 'about',
  workspace: 1,
};

export function visibleTiles(state: WmState): readonly WindowId[] {
  return state.detailSlug
    ? ['about', 'projects', 'detail', 'skills', 'cv']
    : BASE_TILES;
}

export function wmReducer(state: WmState, action: WmAction): WmState {
  switch (action.type) {
    case 'OPEN_DETAIL':
      return { ...state, detailSlug: action.slug, focused: 'detail' };
    case 'CLOSE_DETAIL':
      return { ...state, detailSlug: null, focused: 'projects' };
    case 'FOCUS':
      if (!visibleTiles(state).includes(action.id)) {
        return state;
      }
      return { ...state, focused: action.id };
    case 'SET_WORKSPACE':
      return { ...state, workspace: action.ws };
  }
}
