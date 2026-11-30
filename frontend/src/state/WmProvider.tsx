import { useEffect, useReducer, type ReactNode } from 'react';
import { readHashSlug } from '../wm/hash';
import { loadLayout, saveLayout } from './persist';
import { WmContext } from './wmContext';
import { initialWmState, wmReducer, type WmState } from './wmReducer';

// a drag fires on every pointer move, and none of them need their own write
const SAVE_DELAY = 400;

// The layout from last time and a deep link are both part of the first render, not
// effects that rearrange the grid after it has settled.
function restore(base: WmState): WmState {
  const stored = loadLayout();
  const withLayout = stored ? { ...base, ...stored } : base;
  const slug = readHashSlug();
  return slug
    ? wmReducer(withLayout, { type: 'OPEN_DETAIL', slug })
    : withLayout;
}

export function WmProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(wmReducer, initialWmState, restore);

  useEffect(() => {
    const timer = setTimeout(() => saveLayout(state), SAVE_DELAY);
    return () => clearTimeout(timer);
  }, [state]);

  return (
    <WmContext.Provider value={{ state, dispatch }}>
      {children}
    </WmContext.Provider>
  );
}
