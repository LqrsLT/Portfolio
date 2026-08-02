// Everything tunable lives here so nothing downstream carries a bare number.

function num(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function str(name: string, fallback: string): string {
  return process.env[name] || fallback;
}

export const SSH_PORT = num('SSH_PORT', 2222);
export const SSH_HOST = str('SSH_HOST', '0.0.0.0');

// In compose this is the backend service. Locally it is the published port.
export const API_BASE = str('API_BASE', 'http://localhost:5000');

// Same backend, websocket scheme. Every ssh session opens its own, so the room
// counts and rate limits an ssh visitor exactly like a browser one.
export const CHAT_URL = str(
  'CHAT_URL',
  `${API_BASE.replace(/^http/, 'ws')}/api/chat`,
);

export const HOST_KEY_PATH = str('HOST_KEY_PATH', '.keys/host_ed25519');

// A visitor reading every command still fits in ten minutes.
export const SESSION_TIMEOUT_MS = num('SESSION_TIMEOUT_MS', 10 * 60 * 1000);
export const IDLE_TIMEOUT_MS = num('IDLE_TIMEOUT_MS', 2 * 60 * 1000);

// Nothing the terminal understands is longer than this, so a longer line is noise.
export const MAX_LINE_LENGTH = num('MAX_LINE_LENGTH', 256);

// Long enough to scroll back through a whole visit, short enough to stay bounded.
export const MAX_HISTORY = num('MAX_HISTORY', 50);

export const MAX_SESSIONS = num('MAX_SESSIONS', 32);
export const MAX_SESSIONS_PER_IP = num('MAX_SESSIONS_PER_IP', 4);

// Wider than this and the text stops being readable as a column.
export const MAX_WIDTH = num('MAX_WIDTH', 100);
export const DEFAULT_WIDTH = num('DEFAULT_WIDTH', 80);

export const REQUEST_TIMEOUT_MS = num('REQUEST_TIMEOUT_MS', 5000);
