import type { ChatClient } from '../../frontend/src/chat/client';
import type { CommandActions } from '../../frontend/src/terminal/types';

// The window-manager verbs are overridden or dropped in the ssh registry, so those
// exist to satisfy the shared context. The room is real here, and is per session.
export function makeActions(chat: ChatClient): CommandActions {
  return {
    openProject: () => {},
    setWorkspace: () => {},
    openAdmin: () => {},
    sendMessage: (text) => chat.send(text),
    presence: () => chat.presence(),
  };
}
