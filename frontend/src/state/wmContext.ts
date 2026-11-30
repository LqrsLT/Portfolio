import { createContext, useContext, type Dispatch } from 'react';
import type { WmAction, WmState } from './wmReducer';

export interface WmContextValue {
  state: WmState;
  dispatch: Dispatch<WmAction>;
}

export const WmContext = createContext<WmContextValue | null>(null);

export function useWm(): WmContextValue {
  const ctx = useContext(WmContext);
  if (!ctx) {
    throw new Error('useWm needs a WmProvider above it');
  }
  return ctx;
}
