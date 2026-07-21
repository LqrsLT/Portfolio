import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react';
import { initialWmState, wmReducer, type WmAction, type WmState } from './wmReducer';

interface WmContextValue {
  state: WmState;
  dispatch: Dispatch<WmAction>;
}

const WmContext = createContext<WmContextValue | null>(null);

export function WmProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(wmReducer, initialWmState);
  return <WmContext.Provider value={{ state, dispatch }}>{children}</WmContext.Provider>;
}

export function useWm(): WmContextValue {
  const ctx = useContext(WmContext);
  if (!ctx) {
    throw new Error('useWm needs a WmProvider above it');
  }
  return ctx;
}
