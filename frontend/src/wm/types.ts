// A project window carries its slug, so more than one can be open at a time.
export type WindowId =
  | 'about'
  | 'projects'
  | 'skills'
  | 'cv'
  | 'terminal'
  | 'admin'
  | `detail:${string}`;

export type WindowKind =
  'about' | 'projects' | 'skills' | 'cv' | 'terminal' | 'admin' | 'detail';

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
  about: { id: 'about', title: 'about', closable: false },
  projects: { id: 'projects', title: 'projects', closable: false },
  skills: { id: 'skills', title: 'skills', closable: false },
  cv: { id: 'cv', title: 'cv', closable: false },
  terminal: { id: 'terminal', title: 'terminal', closable: true },
  admin: { id: 'admin', title: 'admin', closable: true },
};

// Slugs come from the database, but one can also arrive from the url hash, so
// the shape is checked before anything is built out of it.
const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function isSlug(value: string): boolean {
  return SLUG.test(value);
}

export function windowMeta(id: WindowId): WmWindow | undefined {
  const slug = detailSlugOf(id);
  if (slug) {
    return isSlug(slug) ? { id, title: slug, closable: true } : undefined;
  }
  return FIXED[id];
}
