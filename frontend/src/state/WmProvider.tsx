import { useReducer, type ReactNode } from 'react';
import { WmContext } from './wmContext';
import { initialWmState, wmReducer } from './wmReducer';

export function WmProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(wmReducer, initialWmState);
  return <WmContext.Provider value={{ state, dispatch }}>{children}</WmContext.Provider>;
}
