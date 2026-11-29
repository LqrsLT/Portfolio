import type { About, Cv, Host, Project, Skill } from './types';

// One message for every failure. The visitor cannot act on a status code, and the
// backend already keeps the detail in its own log.
const FAILURE_MESSAGE = 'Could not load this right now.';

export class ApiError extends Error {
  readonly status: number | null;

  constructor(status: number | null) {
    super(FAILURE_MESSAGE);
    this.name = 'ApiError';
    this.status = status;
  }
}

function isAbort(cause: unknown): boolean {
  return cause instanceof DOMException && cause.name === 'AbortError';
}

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, {
      signal,
      headers: { Accept: 'application/json' },
    });
  } catch (cause) {
    // an aborted request is the caller leaving, not a failure to report
    if (isAbort(cause)) {
      throw cause;
    }
    throw new ApiError(null);
  }

  if (!response.ok) {
    throw new ApiError(response.status);
  }

  try {
    return (await response.json()) as T;
  } catch (cause) {
    if (isAbort(cause)) {
      throw cause;
    }
    throw new ApiError(response.status);
  }
}

export function fetchAbout(signal?: AbortSignal): Promise<About> {
  return request<About>('/api/about', signal);
}

export function fetchSkills(signal?: AbortSignal): Promise<Skill[]> {
  return request<Skill[]>('/api/skills', signal);
}

export function fetchProjects(signal?: AbortSignal): Promise<Project[]> {
  return request<Project[]>('/api/projects', signal);
}

export function fetchCv(signal?: AbortSignal): Promise<Cv> {
  return request<Cv>('/api/cv', signal);
}

export function fetchHost(signal?: AbortSignal): Promise<Host> {
  return request<Host>('/api/host', signal);
}

// Admin calls carry the session cookie and, unlike the read side, say what went
// wrong: the person using this is the one who can fix the input.
export class AdminError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AdminError';
    this.status = status;
  }
}

const ADMIN_MESSAGES: Record<number, string> = {
  400: 'Something in that form is not valid.',
  401: 'Those details did not work.',
  429: 'Too many attempts. Wait a few minutes.',
};

async function adminRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(path, {
      ...init,
      credentials: 'same-origin',
      headers: { Accept: 'application/json', ...(init.headers ?? {}) },
    });
  } catch (cause) {
    if (isAbort(cause)) {
      throw cause;
    }
    throw new AdminError(0, 'The server did not answer.');
  }

  if (!response.ok) {
    throw new AdminError(
      response.status,
      ADMIN_MESSAGES[response.status] ?? 'That did not work.',
    );
  }

  return (await response.json()) as T;
}

function sendJson<T>(path: string, body: unknown): Promise<T> {
  return adminRequest<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// code is the six digits from the authenticator app, sent as a string so a
// leading zero survives
export function adminLogIn(
  name: string,
  password: string,
  code: string,
): Promise<void> {
  return sendJson('/api/admin/login', { name, password, code });
}

export function adminLogOut(): Promise<void> {
  return sendJson('/api/admin/logout', {});
}

export function adminWhoami(signal?: AbortSignal): Promise<{ name: string }> {
  return adminRequest<{ name: string }>('/api/admin/me', { signal });
}

export function adminSaveProject(project: unknown): Promise<{ slug: string }> {
  return sendJson('/api/admin/projects', project);
}

export function adminDeleteProject(slug: string): Promise<{ slug: string }> {
  return adminRequest<{ slug: string }>(
    `/api/admin/projects/${encodeURIComponent(slug)}`,
    { method: 'DELETE' },
  );
}
