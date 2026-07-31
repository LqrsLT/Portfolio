export const SYNC_CHANNEL = 'wm-sync';

export type SelectionKind = 'project' | 'tech';

export interface Selection {
  kind: SelectionKind;
  // the project slug, or the tech id from the graph
  id: string;
}

type SyncMessage =
  | { type: 'select'; from: string; version: number; selection: Selection | null }
  | { type: 'ask'; from: string };

export interface Sync {
  readonly supported: boolean;
  get: () => Selection | null;
  set: (selection: Selection | null) => void;
  subscribe: (listener: (selection: Selection | null) => void) => () => void;
  stop: () => void;
}

export interface SyncOptions {
  id: string;
  channelName?: string;
}

function unsupportedSync(): Sync {
  let local: Selection | null = null;
  const listeners = new Set<(selection: Selection | null) => void>();
  return {
    supported: false,
    get: () => local,
    set: (selection) => {
      local = selection;
      for (const listener of listeners) {
        listener(local);
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      listener(local);
      return () => listeners.delete(listener);
    },
    stop: () => listeners.clear(),
  };
}

export function createSync({ id, channelName = SYNC_CHANNEL }: SyncOptions): Sync {
  // one tab still selects things, it just has nobody to tell
  if (typeof BroadcastChannel === 'undefined') {
    return unsupportedSync();
  }

  const channel = new BroadcastChannel(channelName);
  const listeners = new Set<(selection: Selection | null) => void>();
  let selection: Selection | null = null;
  let version = 0;
  let stopped = false;

  const emit = () => {
    for (const listener of listeners) {
      listener(selection);
    }
  };

  channel.onmessage = (event: MessageEvent<SyncMessage>) => {
    const message = event.data;

    if (message.type === 'ask') {
      if (version > 0) {
        channel.postMessage({ type: 'select', from: id, version, selection });
      }
      return;
    }

    if (message.type !== 'select') {
      return;
    }

    // last write wins, and the window id breaks a tie so both sides agree
    const newer =
      message.version > version || (message.version === version && message.from > id);
    if (!newer) {
      return;
    }

    version = message.version;
    selection = message.selection;
    emit();
  };

  // a window that joins late asks whoever is already here
  channel.postMessage({ type: 'ask', from: id });

  return {
    supported: true,
    get: () => selection,
    set: (next) => {
      if (stopped) {
        return;
      }
      version += 1;
      selection = next;
      channel.postMessage({ type: 'select', from: id, version, selection });
      emit();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      listener(selection);
      return () => listeners.delete(listener);
    },
    stop: () => {
      stopped = true;
      channel.close();
      listeners.clear();
    },
  };
}
