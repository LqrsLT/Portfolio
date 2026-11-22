import type {
  About,
  Cv,
  Host,
  Project,
  Skill,
} from '../../frontend/src/api/types';
import type { CommandApi } from '../../frontend/src/terminal/types';
import { API_BASE, REQUEST_TIMEOUT_MS } from './config';

// The browser client hardcodes relative /api paths, which is right for the browser
// and useless from a container. Same endpoints, absolute base, own timeout.
const FAILURE_MESSAGE = 'Could not load this right now.';

async function request<T>(path: string, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      signal: combined,
      headers: { Accept: 'application/json' },
    });
  } catch (cause) {
    // the visitor leaving is not a failure worth printing
    if (signal?.aborted) {
      throw cause;
    }
    throw new Error(FAILURE_MESSAGE);
  }

  if (!response.ok) {
    throw new Error(FAILURE_MESSAGE);
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new Error(FAILURE_MESSAGE);
  }
}

export const api: CommandApi = {
  fetchAbout: (signal) => request<About>('/api/about', signal),
  fetchSkills: (signal) => request<Skill[]>('/api/skills', signal),
  fetchProjects: (signal) => request<Project[]>('/api/projects', signal),
  fetchCv: (signal) => request<Cv>('/api/cv', signal),
  fetchHost: (signal) => request<Host>('/api/host', signal),
};
