import { parseServerMessage, sayPayload } from './protocol';

// A dropped socket is ordinary, a closed laptop or a backend restart, so it
// retries quietly instead of reporting a failure nobody can act on.
const FIRST_RETRY_MS = 1000;
const MAX_RETRY_MS = 30000;

export interface ChatHandlers {
  // `mine` is true for the echo of something this client sent
  onSaid: (handle: string, text: string, mine: boolean) => void;
  onNotice: (text: string) => void;
  onPresence: (present: number) => void;
}

export interface ChatClient {
  send: (text: string) => boolean;
  presence: () => number | null;
  close: () => void;
}

// Node 22 and every target browser have WebSocket as a global, so this file is
// shared by the browser terminal and the ssh service.
export function connectChat(url: string, handlers: ChatHandlers): ChatClient {
  let socket: WebSocket | null = null;
  let handle: string | null = null;
  let present: number | null = null;
  let retry = FIRST_RETRY_MS;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;

  const open = (): void => {
    if (stopped) {
      return;
    }

    const next = new WebSocket(url);
    socket = next;

    next.onopen = () => {
      retry = FIRST_RETRY_MS;
    };

    next.onmessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string') {
        return;
      }
      const message = parseServerMessage(event.data);
      if (!message) {
        return;
      }

      switch (message.type) {
        case 'welcome':
          handle = message.handle;
          present = message.present;
          handlers.onPresence(message.present);
          return;
        case 'presence':
          present = message.present;
          handlers.onPresence(message.present);
          return;
        case 'said':
          handlers.onSaid(
            message.handle,
            message.text,
            message.handle === handle,
          );
          return;
        case 'notice':
          handlers.onNotice(message.text);
      }
    };

    next.onclose = () => {
      socket = null;
      handle = null;
      present = null;
      if (stopped) {
        return;
      }
      timer = setTimeout(open, retry);
      retry = Math.min(retry * 2, MAX_RETRY_MS);
    };

    // an error is always followed by a close, which is where the retry lives
    next.onerror = () => next.close();
  };

  open();

  return {
    send: (text: string) => {
      if (!socket || socket.readyState !== WebSocket.OPEN) {
        return false;
      }
      socket.send(sayPayload(text));
      return true;
    },
    presence: () => present,
    close: () => {
      stopped = true;
      if (timer) {
        clearTimeout(timer);
      }
      socket?.close();
    },
  };
}
