// A project window carries its slug, so more than one can be open at a time.
export type WindowId =
  | 'about'
  | 'projects'
  | 'skills'
  | 'cv'
  | 'terminal'
  | 'map'
  | `detail:${string}`;

export type WindowKind =
  'about' | 'projects' | 'skills' | 'cv' | 'terminal' | 'map' | 'detail';

export type WorkspaceId = 1 | 2;

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Size {
  w: number;
  h: number;
}

export interface WmWindow {
  id: WindowId;
  title: string;
  closable: boolean;
  // only the two windows that stand on their own can become a real browser window
  poppable: boolean;
}

const DETAIL_PREFIX = 'detail:';

export function detailId(slug: string): WindowId {
  return `${DETAIL_PREFIX}${slug}`;
}

export function detailSlugOf(id: WindowId): string | null {
  return id.startsWith(DETAIL_PREFIX) ? id.slice(DETAIL_PREFIX.length) : null;
}

export function windowKind(id: WindowId): WindowKind {
  return detailSlugOf(id) ? 'detail' : (id as WindowKind);
}

const FIXED: Record<string, WmWindow> = {
  about: { id: 'about', title: 'about', closable: false, poppable: false },
  projects: {
    id: 'projects',
    title: 'projects',
    closable: false,
    poppable: false,
  },
  skills: { id: 'skills', title: 'skills', closable: false, poppable: false },
  cv: { id: 'cv', title: 'cv', closable: false, poppable: false },
  terminal: {
    id: 'terminal',
    title: 'terminal',
    closable: false,
    poppable: true,
  },
  map: { id: 'map', title: 'map', closable: false, poppable: true },
};

export function windowMeta(id: WindowId): WmWindow {
  const slug = detailSlugOf(id);
  if (slug) {
    return { id, title: slug, closable: true, poppable: false };
  }
  return FIXED[id];
}
