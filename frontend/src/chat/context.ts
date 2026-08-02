import { createContext, useContext } from 'react';

export interface ChatLine {
  // monotonic, so a reader's position survives the log dropping its oldest
  seq: number;
  handle: string;
  text: string;
  notice: boolean;
}

export interface ChatValue {
  log: readonly ChatLine[];
  present: number | null;
  readThrough: number;
  unread: boolean;
  markRead: () => void;
  send: (text: string) => boolean;
}

export const ChatContext = createContext<ChatValue | null>(null);

// A dead room rather than a throw, so a component can be rendered in a test
// without standing up a socket.
const SILENT: ChatValue = {
  log: [],
  present: null,
  readThrough: 0,
  unread: false,
  markRead: () => {},
  send: () => false,
};

export function useChat(): ChatValue {
  return useContext(ChatContext) ?? SILENT;
}
