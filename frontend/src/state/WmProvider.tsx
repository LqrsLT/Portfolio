import { useReducer, type ReactNode } from 'react';
import { readHashSlug } from '../wm/hash';
import { WmContext } from './wmContext';
import { initialWmState, wmReducer, type WmState } from './wmReducer';

// A deep link is part of the first render, not an effect that opens a tile after
// the grid has already settled.
function withHashSlug(base: WmState): WmState {
  const slug = readHashSlug();
  return slug ? wmReducer(base, { type: 'OPEN_DETAIL', slug }) : base;
}

export function WmProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(wmReducer, initialWmState, withHashSlug);
  return <WmContext.Provider value={{ state, dispatch }}>{children}</WmContext.Provider>;
}
