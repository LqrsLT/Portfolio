import {
  BASE_WINDOWS,
  type Placement,
  type SlotId,
  type Splits,
} from '../wm/seams';
import {
  detailId,
  detailSlugOf,
  windowKind,
  type Point,
  type Size,
  type WindowId,
  type WorkspaceId,
} from '../wm/types';

// A window that was popped out of the grid: it keeps its own position and size, and
// remembers the slot it left so a swap has somewhere to put the other one.
export interface Floating {
  pos: Point;
  size: Size;
  home: SlotId | null;
}

export interface WmState {
  // open project slugs, in the order they were opened
  details: readonly string[];
  focused: WindowId;
  workspace: WorkspaceId;
  // seam id to fraction, empty meaning the template's own proportions
  splits: Splits;
  // slot id to window, empty meaning every window sits where it started
  placement: Placement;
  floating: Partial<Record<WindowId, Floating>>;
}

export type WmAction =
  | { type: 'OPEN_DETAIL'; slug: string }
  | { type: 'CLOSE_DETAIL'; slug?: string }
  | { type: 'FOCUS'; id: WindowId }
  | { type: 'SET_WORKSPACE'; ws: WorkspaceId }
  | { type: 'RESIZE_SEAM'; id: string; at: number }
  | {
      type: 'FLOAT_WINDOW';
      id: WindowId;
      pos: Point;
      size: Size;
      home: SlotId | null;
    }
  | { type: 'TILE_WINDOW'; id: WindowId; slot: SlotId; displaced?: WindowId }
  | { type: 'MOVE_WINDOW'; id: WindowId; pos: Point }
  | { type: 'RESIZE_WINDOW'; id: WindowId; size: Size };

export const initialWmState: WmState = {
  details: [],
  focused: 'about',
  workspace: 1,
  splits: {},
  placement: {},
  floating: {},
};

// Everything on workspace 1, floating or not. The terminal is one of them.
export function visibleWindows(state: WmState): readonly WindowId[] {
  return [...BASE_WINDOWS, ...state.details.map(detailId)];
}

export function tiledWindows(state: WmState): readonly WindowId[] {
  return visibleWindows(state).filter((id) => !state.floating[id]);
}

// Only one project window sits in the grid. Opening another replaces that one, and
// leaves every popped out project alone.
export function tiledDetail(state: WmState): string | null {
  const id = tiledWindows(state).find((w) => windowKind(w) === 'detail');
  return id ? detailSlugOf(id) : null;
}

function withoutSlotsOf(placement: Placement, id: WindowId): Placement {
  return Object.fromEntries(
    Object.entries(placement).filter(([, who]) => who !== id),
  );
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
    placement: withoutSlotsOf(state.placement, id),
    floating: withoutWindow(state.floating, id),
  };
}

export function wmReducer(state: WmState, action: WmAction): WmState {
  switch (action.type) {
    case 'OPEN_DETAIL': {
      const focused = detailId(action.slug);
      if (state.details.includes(action.slug)) {
        return { ...state, focused };
      }

      const replacing = tiledDetail(state);
      if (!replacing) {
        return { ...state, details: [...state.details, action.slug], focused };
      }

      // the new project takes over the slot the old one was sitting in
      const old = detailId(replacing);
      const slot = Object.entries(state.placement).find(
        ([, who]) => who === old,
      )?.[0];
      const kept = closeDetail(state, replacing);
      return {
        ...kept,
        details: [...kept.details, action.slug],
        placement: slot
          ? { ...kept.placement, [slot]: focused }
          : kept.placement,
        focused,
      };
    }
    case 'CLOSE_DETAIL': {
      const slug = action.slug ?? tiledDetail(state);
      return slug ? closeDetail(state, slug) : state;
    }
    case 'FOCUS':
      if (!visibleWindows(state).includes(action.id)) {
        return state;
      }
      return { ...state, focused: action.id };
    case 'SET_WORKSPACE':
      return { ...state, workspace: action.ws };
    case 'RESIZE_SEAM':
      // the seam core does the clamping, this only records where it landed
      return { ...state, splits: { ...state.splits, [action.id]: action.at } };
    case 'FLOAT_WINDOW':
      return {
        ...state,
        focused: action.id,
        placement: withoutSlotsOf(state.placement, action.id),
        floating: {
          ...state.floating,
          [action.id]: {
            pos: action.pos,
            size: action.size,
            home: action.home,
          },
        },
      };
    case 'TILE_WINDOW': {
      const home = state.floating[action.id]?.home ?? null;
      const placement: Record<SlotId, WindowId> = {
        ...withoutSlotsOf(state.placement, action.id),
        [action.slot]: action.id,
      };
      // the window already sitting there takes the slot this one came from
      if (action.displaced && action.displaced !== action.id && home) {
        placement[home] = action.displaced;
      }
      return {
        ...state,
        focused: action.id,
        placement,
        floating: withoutWindow(state.floating, action.id),
      };
    }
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
