// A project window carries its slug, so more than one can be open at a time.
export type WindowId =
  | 'about'
  | 'projects'
  | 'skills'
  | 'cv'
  | 'terminal'
  | 'map'
  | 'admin'
  | `detail:${string}`;

export type WindowKind =
  | 'about'
  | 'projects'
  | 'skills'
  | 'cv'
  | 'terminal'
  | 'map'
  | 'admin'
  | 'detail';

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
  // a window that fetches its own content can become a real browser window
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
  admin: { id: 'admin', title: 'admin', closable: true, poppable: false },
};

// Slugs come from the database, but this one can also arrive from the url bar, so
// the shape is checked before anything is built out of it.
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function isSlug(value: string): boolean {
  return SLUG.test(value);
}

export function windowMeta(id: WindowId): WmWindow | undefined {
  const slug = detailSlugOf(id);
  if (slug) {
    return isSlug(slug)
      ? { id, title: slug, closable: true, poppable: true }
      : undefined;
  }
  return FIXED[id];
}
