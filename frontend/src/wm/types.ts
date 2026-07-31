export type WindowId =
  'about' | 'projects' | 'detail' | 'skills' | 'cv' | 'terminal' | 'map';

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
  // only the two windows that stand on their own can become a real window
  poppable: boolean;
}

export const WINDOWS: Record<WindowId, WmWindow> = {
  about: { id: 'about', title: 'about', closable: false, poppable: false },
  projects: {
    id: 'projects',
    title: 'projects',
    closable: false,
    poppable: false,
  },
  detail: { id: 'detail', title: 'project', closable: true, poppable: false },
  skills: { id: 'skills', title: 'skills', closable: false, poppable: false },
  cv: { id: 'cv', title: 'cv', closable: false, poppable: false },
  // the terminal is part of the desk, it opens with the page and stays
  terminal: {
    id: 'terminal',
    title: 'terminal',
    closable: false,
    poppable: true,
  },
  map: { id: 'map', title: 'map', closable: false, poppable: true },
};
