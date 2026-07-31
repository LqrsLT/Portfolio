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
    response = await fetch(path, { signal, headers: { Accept: 'application/json' } });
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
