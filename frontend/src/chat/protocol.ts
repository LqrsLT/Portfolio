// The wire format between a terminal and the room. No DOM and no React here, so
// the ssh service imports this file directly the way it imports the command core.

export type ServerMessage =
  | { type: 'welcome'; handle: string; present: number }
  | { type: 'presence'; present: number }
  | { type: 'said'; handle: string; text: string }
  | { type: 'notice'; text: string };

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

// Everything off the socket is checked before it is trusted, the same as any
// other input from the network. An unrecognised frame is dropped, not guessed at.
export function parseServerMessage(raw: string): ServerMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof data !== 'object' || data === null) {
    return null;
  }
  const message = data as Record<string, unknown>;

  switch (message.type) {
    case 'welcome':
      return isString(message.handle) && isCount(message.present)
        ? { type: 'welcome', handle: message.handle, present: message.present }
        : null;
    case 'presence':
      return isCount(message.present)
        ? { type: 'presence', present: message.present }
        : null;
    case 'said':
      return isString(message.handle) && isString(message.text)
        ? { type: 'said', handle: message.handle, text: message.text }
        : null;
    case 'notice':
      return isString(message.text)
        ? { type: 'notice', text: message.text }
        : null;
    default:
      return null;
  }
}

export function sayPayload(text: string): string {
  return JSON.stringify({ type: 'say', text });
}
