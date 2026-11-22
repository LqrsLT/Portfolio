import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { connectChat, type ChatClient } from './client';
import { ChatContext, type ChatLine, type ChatValue } from './context';

// Long enough that a visitor who left the terminal closed still sees a
// conversation when they open it, short enough to stay bounded.
const MAX_LOG = 200;

// Relative, because the socket has to follow whatever host and scheme the page
// was served from.
function chatUrl(): string {
  const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${scheme}//${window.location.host}/api/chat`;
}

export function ChatProvider({ children }: { children: ReactNode }) {
  const [log, setLog] = useState<ChatLine[]>([]);
  const [present, setPresent] = useState<number | null>(null);
  const [readThrough, setReadThrough] = useState(0);
  const clientRef = useRef<ChatClient | null>(null);
  const seqRef = useRef(0);

  useEffect(() => {
    const append = (handle: string, text: string, notice: boolean): void => {
      seqRef.current += 1;
      const entry: ChatLine = { seq: seqRef.current, handle, text, notice };
      setLog((current) => [...current, entry].slice(-MAX_LOG));
    };

    const client = connectChat(chatUrl(), {
      onSaid: (handle, text, mine) => append(mine ? 'you' : handle, text, false),
      onNotice: (text) => append('room', text, true),
      onPresence: setPresent,
    });
    clientRef.current = client;

    return () => {
      client.close();
      clientRef.current = null;
    };
  }, []);

  const value = useMemo<ChatValue>(
    () => ({
      log,
      present,
      readThrough,
      unread: log.some((entry) => entry.seq > readThrough),
      markRead: () => setReadThrough(seqRef.current),
      send: (text: string) => clientRef.current?.send(text) ?? false,
    }),
    [log, present, readThrough],
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}
