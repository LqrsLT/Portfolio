# Phase 1: feat/wm-shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The window-manager shell — TypeScript toolchain, pure-TS WM core, window chrome, desktop grid, bar, placeholder content, mobile stacking, motion — looking like the approved design with fake data.

**Architecture:** Pure-TS WM core (`wm/`) computes tile rects from templates; a React layer (`Desktop`) renders them as absolutely-positioned windows with animated reflow. State is one reducer. Content components are WM-ignorant placeholders this phase. Spec: `.claude/dev/active/website-remake/DESIGN.md`.

**Tech Stack:** React 18, Vite 7, Tailwind 3, TypeScript (new), vitest (new, approved), typescript-eslint (new).

## Global Constraints

- Working dir for all npm commands: `frontend/`. All paths below are repo-relative.
- Runtime dependencies: only `lucide-react` (icons, user-approved 2026-07-21). Approved dev deps: `typescript`, `typescript-eslint`, `@types/react`, `@types/react-dom`, `vitest`. Nothing else.
- Frontend rules F1–F8 apply (`.claude/rules/frontend.md`): Tailwind-first, component CSS only for keyframes with justification, semantic elements, AA contrast, `prefers-reduced-motion` gating, mobile-first.
- Error rules E7–E9 apply (no fetches this phase, but effects clean up).
- Comments per R11: short, plain, no rule codes, no em dashes.
- Git per `.claude/rules/git.md`: branch `feat/wm-shell` off `development`; one-line conventional commits, no scope parens, no emoji, no attribution; NEVER push.
- Dark-first: near-black bg, white monoline chrome, single accent (decided Task 10).
- ASCII only in source and UI string literals: no unicode symbol characters, no en/em dashes (write `2022-24`, not an en dash). Icons come from `lucide-react` (size 16, `strokeWidth={1.5}`); hand-drawn inline SVG only where lucide has no fitting icon (current lucide ships no brand icons, so the GitHub mark in Bar.tsx is the one hand-drawn exception). Never unicode glyphs as icons.
- Legacy pages stay on disk this phase, unrendered; they are deleted in phase 2.
- Every task ends with `npm run lint`, `npm run typecheck`, `npm run test -- --run`, `npm run build` green unless the step says otherwise.

---

### Task 1: Branch + TypeScript toolchain

**Files:**
- Create: `frontend/tsconfig.json`, `frontend/vitest.config.ts`
- Modify: `frontend/package.json` (scripts + devDeps), `frontend/eslint.config.mjs`
- Test: `frontend/src/wm/smoke.test.ts` (temporary, deleted in Task 2)

**Interfaces:**
- Consumes: nothing.
- Produces: working `npm run typecheck` (tsc), `npm run test` (vitest), TS-aware eslint. All later tasks assume these commands exist.

- [ ] **Step 1: Branch**

```bash
git switch development && git switch -c feat/wm-shell
```

- [ ] **Step 2: Install approved dev dependencies**

```bash
cd frontend && npm i -D typescript typescript-eslint @types/react @types/react-dom vitest
```

Review the `package-lock.json` diff like code (S8) before the task commit.

- [ ] **Step 3: Create `frontend/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "allowJs": true,
    "checkJs": false,
    "noEmit": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true
  },
  "include": ["src"]
}
```

`allowJs` keeps the legacy `.jsx` compiling; it flips off in phase 2 when legacy dies.

- [ ] **Step 4: Create `frontend/vitest.config.ts`**

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
```

- [ ] **Step 5: Add scripts to `frontend/package.json`**

In `"scripts"`, add:

```json
"typecheck": "tsc --noEmit",
"test": "vitest"
```

- [ ] **Step 6: Extend `frontend/eslint.config.mjs` for TS**

Add the import at the top and the TS block after the existing js/jsx block:

```js
import tseslint from 'typescript-eslint';
```

```js
  ...tseslint.configs.recommended.map((c) => ({
    ...c,
    files: ['**/*.{ts,tsx}'],
  })),
  {
    files: ['**/*.tsx'],
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': 'warn',
    },
  },
```

- [ ] **Step 7: Write smoke test `frontend/src/wm/smoke.test.ts`**

```ts
import { describe, expect, it } from 'vitest';

describe('toolchain', () => {
  it('runs typescript tests', () => {
    const n: number = 2;
    expect(n + n).toBe(4);
  });
});
```

- [ ] **Step 8: Verify everything runs**

```bash
npm run test -- --run   # 1 passed
npm run typecheck       # exits 0
npm run lint            # exits 0
npm run build           # vite build succeeds
```

- [ ] **Step 9: Commit**

```bash
git add frontend/tsconfig.json frontend/vitest.config.ts frontend/package.json frontend/package-lock.json frontend/eslint.config.mjs frontend/src/wm/smoke.test.ts
git commit -m "feat: add typescript and vitest toolchain"
```

---

### Task 2: WM core — types and tiling layout

**Files:**
- Create: `frontend/src/wm/types.ts`, `frontend/src/wm/layout.ts`
- Test: `frontend/src/wm/layout.test.ts`
- Delete: `frontend/src/wm/smoke.test.ts`

**Interfaces:**
- Consumes: nothing (pure TS, no React).
- Produces (later tasks import exactly these):

```ts
// types.ts
export type WindowId = 'about' | 'projects' | 'detail' | 'skills' | 'cv' | 'terminal' | 'map';
export type WorkspaceId = 1 | 2;
export interface Rect { x: number; y: number; w: number; h: number; }
export interface Size { w: number; h: number; }
export interface WmWindow { id: WindowId; title: string; closable: boolean; }
export const WINDOWS: Record<WindowId, WmWindow>;
// layout.ts
export const GRID_GAP = 16;
export const BASE_TILES: readonly WindowId[];  // ['about','projects','skills','cv']
export function computeLayout(tiled: readonly WindowId[], container: Size): Map<WindowId, Rect>;
```

- [ ] **Step 1: Write failing tests `frontend/src/wm/layout.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { BASE_TILES, computeLayout, GRID_GAP } from './layout';

const CONTAINER = { w: 1000, h: 800 };

describe('computeLayout', () => {
  it('places the base set on the two-column template', () => {
    const rects = computeLayout(BASE_TILES, CONTAINER);
    expect(rects.get('about')).toEqual({ x: 8, y: 8, w: 484, h: 464 });
    expect(rects.get('skills')).toEqual({ x: 8, y: 488, w: 484, h: 304 });
    expect(rects.get('projects')).toEqual({ x: 508, y: 8, w: 484, h: 424 });
    expect(rects.get('cv')).toEqual({ x: 508, y: 448, w: 484, h: 344 });
  });

  it('uses the three-column template when detail is open', () => {
    const rects = computeLayout([...BASE_TILES, 'detail'], CONTAINER);
    expect(rects.size).toBe(5);
    expect(rects.get('projects')).toEqual({ x: 288, y: 8, w: 324, h: 784 });
    expect(rects.get('detail')).toEqual({ x: 628, y: 8, w: 364, h: 464 });
  });

  it('is order-insensitive when matching templates', () => {
    const a = computeLayout(['cv', 'about', 'projects', 'skills'], CONTAINER);
    expect(a.get('about')).toEqual({ x: 8, y: 8, w: 484, h: 464 });
  });

  it('falls back to an even vertical stack for unknown sets', () => {
    const rects = computeLayout(['about', 'cv'], CONTAINER);
    expect(rects.get('about')).toEqual({ x: 8, y: 8, w: 984, h: 384 });
    expect(rects.get('cv')).toEqual({ x: 8, y: 408, w: 984, h: 384 });
  });

  it('keeps a uniform gap between neighbouring rects', () => {
    const rects = computeLayout(BASE_TILES, CONTAINER);
    const about = rects.get('about')!;
    const skills = rects.get('skills')!;
    expect(skills.y - (about.y + about.h)).toBe(GRID_GAP);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm run test -- --run`
Expected: FAIL, cannot resolve `./layout`.

- [ ] **Step 3: Implement `frontend/src/wm/types.ts`**

```ts
export type WindowId = 'about' | 'projects' | 'detail' | 'skills' | 'cv' | 'terminal' | 'map';

export type WorkspaceId = 1 | 2;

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

export const WINDOWS: Record<WindowId, WmWindow> = {
  about: { id: 'about', title: 'about', closable: false },
  projects: { id: 'projects', title: 'projects', closable: false },
  detail: { id: 'detail', title: 'project', closable: true },
  skills: { id: 'skills', title: 'skills', closable: false },
  cv: { id: 'cv', title: 'cv', closable: false },
  terminal: { id: 'terminal', title: 'terminal', closable: true },
  map: { id: 'map', title: 'map', closable: false },
};
```

- [ ] **Step 4: Implement `frontend/src/wm/layout.ts`**

```ts
import type { Rect, Size, WindowId } from './types';

export const GRID_GAP = 16;

export const BASE_TILES: readonly WindowId[] = ['about', 'projects', 'skills', 'cv'];

interface Frac {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Template {
  tiles: readonly WindowId[];
  slots: Partial<Record<WindowId, Frac>>;
}

const TEMPLATES: readonly Template[] = [
  {
    tiles: BASE_TILES,
    slots: {
      about: { x: 0, y: 0, w: 0.5, h: 0.6 },
      skills: { x: 0, y: 0.6, w: 0.5, h: 0.4 },
      projects: { x: 0.5, y: 0, w: 0.5, h: 0.55 },
      cv: { x: 0.5, y: 0.55, w: 0.5, h: 0.45 },
    },
  },
  {
    tiles: ['about', 'projects', 'skills', 'cv', 'detail'],
    slots: {
      about: { x: 0, y: 0, w: 0.28, h: 0.55 },
      skills: { x: 0, y: 0.55, w: 0.28, h: 0.45 },
      projects: { x: 0.28, y: 0, w: 0.34, h: 1 },
      detail: { x: 0.62, y: 0, w: 0.38, h: 0.6 },
      cv: { x: 0.62, y: 0.6, w: 0.38, h: 0.4 },
    },
  },
];

function sameSet(a: readonly WindowId[], b: readonly WindowId[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

function toRect(frac: Frac, container: Size): Rect {
  const half = GRID_GAP / 2;
  return {
    x: Math.round(frac.x * container.w) + half,
    y: Math.round(frac.y * container.h) + half,
    w: Math.round(frac.w * container.w) - GRID_GAP,
    h: Math.round(frac.h * container.h) - GRID_GAP,
  };
}

export function computeLayout(tiled: readonly WindowId[], container: Size): Map<WindowId, Rect> {
  const rects = new Map<WindowId, Rect>();
  const template = TEMPLATES.find((t) => sameSet(t.tiles, tiled));

  if (template) {
    for (const id of tiled) {
      rects.set(id, toRect(template.slots[id]!, container));
    }
    return rects;
  }

  // unknown combos stack vertically so nothing ever disappears
  const rowFrac = 1 / tiled.length;
  tiled.forEach((id, i) => {
    rects.set(id, toRect({ x: 0, y: i * rowFrac, w: 1, h: rowFrac }, container));
  });
  return rects;
}
```

- [ ] **Step 5: Run tests, delete smoke test**

Run: `npm run test -- --run`
Expected: all layout tests PASS. Then `rm frontend/src/wm/smoke.test.ts` and re-run.

- [ ] **Step 6: Full verification + commit**

```bash
npm run lint && npm run typecheck && npm run build
git add frontend/src/wm
git commit -m "feat: add wm core types and template tiling layout"
```

---

### Task 3: WM state reducer + context hook

**Files:**
- Create: `frontend/src/state/wmReducer.ts`, `frontend/src/state/useWm.tsx`
- Test: `frontend/src/state/wmReducer.test.ts`

**Interfaces:**
- Consumes: `WindowId`, `WorkspaceId`, `BASE_TILES` from Task 2.
- Produces:

```ts
// wmReducer.ts
export interface WmState { detailSlug: string | null; focused: WindowId; workspace: WorkspaceId; }
export type WmAction =
  | { type: 'OPEN_DETAIL'; slug: string }
  | { type: 'CLOSE_DETAIL' }
  | { type: 'FOCUS'; id: WindowId }
  | { type: 'SET_WORKSPACE'; ws: WorkspaceId };
export const initialWmState: WmState;
export function wmReducer(state: WmState, action: WmAction): WmState;
export function visibleTiles(state: WmState): readonly WindowId[];
// useWm.tsx
export function WmProvider({ children }: { children: ReactNode }): JSX element;
export function useWm(): { state: WmState; dispatch: Dispatch<WmAction> };
```

- [ ] **Step 1: Write failing tests `frontend/src/state/wmReducer.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { initialWmState, visibleTiles, wmReducer } from './wmReducer';

describe('wmReducer', () => {
  it('starts on workspace 1 focused on about with no detail', () => {
    expect(initialWmState).toEqual({ detailSlug: null, focused: 'about', workspace: 1 });
  });

  it('opens a detail and focuses it', () => {
    const s = wmReducer(initialWmState, { type: 'OPEN_DETAIL', slug: 'esread' });
    expect(s.detailSlug).toBe('esread');
    expect(s.focused).toBe('detail');
  });

  it('replaces the open detail instead of stacking', () => {
    const a = wmReducer(initialWmState, { type: 'OPEN_DETAIL', slug: 'esread' });
    const b = wmReducer(a, { type: 'OPEN_DETAIL', slug: 'escam' });
    expect(b.detailSlug).toBe('escam');
    expect(visibleTiles(b)).toHaveLength(5);
  });

  it('close returns focus to projects', () => {
    const a = wmReducer(initialWmState, { type: 'OPEN_DETAIL', slug: 'esread' });
    const b = wmReducer(a, { type: 'CLOSE_DETAIL' });
    expect(b.detailSlug).toBeNull();
    expect(b.focused).toBe('projects');
  });

  it('ignores focus on a window that is not visible', () => {
    const s = wmReducer(initialWmState, { type: 'FOCUS', id: 'detail' });
    expect(s).toBe(initialWmState);
  });

  it('switches workspace', () => {
    const s = wmReducer(initialWmState, { type: 'SET_WORKSPACE', ws: 2 });
    expect(s.workspace).toBe(2);
  });

  it('derives visible tiles from detail state', () => {
    expect(visibleTiles(initialWmState)).toEqual(['about', 'projects', 'skills', 'cv']);
    const s = wmReducer(initialWmState, { type: 'OPEN_DETAIL', slug: 'esread' });
    expect(visibleTiles(s)).toEqual(['about', 'projects', 'skills', 'cv', 'detail']);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm run test -- --run` — FAIL, cannot resolve `./wmReducer`.

- [ ] **Step 3: Implement `frontend/src/state/wmReducer.ts`**

```ts
import { BASE_TILES } from '../wm/layout';
import type { WindowId, WorkspaceId } from '../wm/types';

export interface WmState {
  detailSlug: string | null;
  focused: WindowId;
  workspace: WorkspaceId;
}

export type WmAction =
  | { type: 'OPEN_DETAIL'; slug: string }
  | { type: 'CLOSE_DETAIL' }
  | { type: 'FOCUS'; id: WindowId }
  | { type: 'SET_WORKSPACE'; ws: WorkspaceId };

export const initialWmState: WmState = {
  detailSlug: null,
  focused: 'about',
  workspace: 1,
};

export function visibleTiles(state: WmState): readonly WindowId[] {
  return state.detailSlug ? [...BASE_TILES, 'detail'] : BASE_TILES;
}

export function wmReducer(state: WmState, action: WmAction): WmState {
  switch (action.type) {
    case 'OPEN_DETAIL':
      return { ...state, detailSlug: action.slug, focused: 'detail' };
    case 'CLOSE_DETAIL':
      return { ...state, detailSlug: null, focused: 'projects' };
    case 'FOCUS':
      if (!visibleTiles(state).includes(action.id)) {
        return state;
      }
      return { ...state, focused: action.id };
    case 'SET_WORKSPACE':
      return { ...state, workspace: action.ws };
  }
}
```

- [ ] **Step 4: Run tests**

Run: `npm run test -- --run` — all PASS.

- [ ] **Step 5: Implement `frontend/src/state/useWm.tsx`**

```tsx
import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from 'react';
import { initialWmState, wmReducer, type WmAction, type WmState } from './wmReducer';

interface WmContextValue {
  state: WmState;
  dispatch: Dispatch<WmAction>;
}

const WmContext = createContext<WmContextValue | null>(null);

export function WmProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(wmReducer, initialWmState);
  return <WmContext.Provider value={{ state, dispatch }}>{children}</WmContext.Provider>;
}

export function useWm(): WmContextValue {
  const ctx = useContext(WmContext);
  if (!ctx) {
    throw new Error('useWm needs a WmProvider above it');
  }
  return ctx;
}
```

- [ ] **Step 6: Full verification + commit**

```bash
npm run lint && npm run typecheck && npm run test -- --run && npm run build
git add frontend/src/state
git commit -m "feat: add wm state reducer and context hook"
```

---

### Task 4: Window chrome component

**Files:**
- Create: `frontend/src/Components/Window/Window.tsx`, `frontend/src/Components/Window/Window.css`

**Interfaces:**
- Consumes: `WindowId` from Task 2.
- Produces:

```ts
interface WindowProps {
  id: WindowId;
  title: string;
  focused: boolean;
  onFocus: (id: WindowId) => void;
  onClose?: () => void;   // close button renders only when provided
  children: ReactNode;
}
export default function Window(props: WindowProps): JSX element;
```

- [ ] **Step 1: Implement `frontend/src/Components/Window/Window.tsx`**

```tsx
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { WindowId } from '../../wm/types';
import './Window.css';

interface WindowProps {
  id: WindowId;
  title: string;
  focused: boolean;
  onFocus: (id: WindowId) => void;
  onClose?: () => void;
  children: ReactNode;
}

export default function Window({ id, title, focused, onFocus, onClose, children }: WindowProps) {
  return (
    <section
      aria-label={title}
      tabIndex={0}
      onFocus={() => onFocus(id)}
      onMouseDown={() => onFocus(id)}
      className={`wm-window flex h-full w-full flex-col border bg-transparent outline-none transition-colors motion-reduce:transition-none ${
        focused ? 'border-accent' : 'border-stroke/40'
      }`}
    >
      <header className="flex items-center justify-between border-b border-inherit px-3 py-1 font-mono text-xs lowercase tracking-wide">
        <span>{title}</span>
        {onClose && (
          <button
            type="button"
            aria-label={`close ${title}`}
            onClick={onClose}
            className="px-1 hover:text-accent focus-visible:text-accent"
          >
            <X size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
    </section>
  );
}
```

- [ ] **Step 2: Implement `frontend/src/Components/Window/Window.css`**

CSS file justified: keyframes are not expressible as utilities. Draw-in reveals the border like the logo's path animation; refined in Task 10.

```css
@media (prefers-reduced-motion: no-preference) {
  .wm-window {
    animation: wm-window-in 500ms ease-out both;
  }

  @keyframes wm-window-in {
    from {
      clip-path: inset(0 100% 100% 0);
      opacity: 0;
    }
    to {
      clip-path: inset(0);
      opacity: 1;
    }
  }
}
```

- [ ] **Step 3: Verify + commit**

`border-accent` and `border-stroke` come from Tailwind tokens added in Task 7; until then the classes are inert, the build must still pass.

```bash
npm run lint && npm run typecheck && npm run build
git add frontend/src/Components/Window
git commit -m "feat: add window chrome component with draw-in animation"
```

---

### Task 5: Bar

**Files:**
- Create: `frontend/src/Components/Bar/Bar.tsx`, `frontend/src/Components/Bar/clock.ts`
- Test: `frontend/src/Components/Bar/clock.test.ts`

**Interfaces:**
- Consumes: `WorkspaceId` from Task 2.
- Produces:

```ts
// clock.ts
export function formatClock(date: Date): string;  // 'HH:MM', zero padded
// Bar.tsx
interface BarProps { workspace: WorkspaceId; onWorkspace: (ws: WorkspaceId) => void; }
export default function Bar(props: BarProps): JSX element;
```

- [ ] **Step 1: Write failing test `frontend/src/Components/Bar/clock.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { formatClock } from './clock';

describe('formatClock', () => {
  it('zero pads hours and minutes', () => {
    expect(formatClock(new Date(2026, 6, 21, 9, 5))).toBe('09:05');
  });

  it('handles the afternoon', () => {
    expect(formatClock(new Date(2026, 6, 21, 14, 32))).toBe('14:32');
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `npm run test -- --run` — FAIL, cannot resolve `./clock`.

- [ ] **Step 3: Implement `frontend/src/Components/Bar/clock.ts`**

```ts
export function formatClock(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
```

- [ ] **Step 4: Run tests — PASS**

- [ ] **Step 5: Implement `frontend/src/Components/Bar/Bar.tsx`**

Icons are small inline SVGs, monoline like the chrome. The mail link uses the public contact address, the GitHub link the public profile.

```tsx
import { Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { WorkspaceId } from '../../wm/types';
import { formatClock } from './clock';

interface BarProps {
  workspace: WorkspaceId;
  onWorkspace: (ws: WorkspaceId) => void;
}

const WORKSPACES: readonly WorkspaceId[] = [1, 2];

export default function Bar({ workspace, onWorkspace }: BarProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <nav
      aria-label="site bar"
      className="flex h-10 items-center justify-between border-b border-stroke/40 px-3 font-mono text-xs"
    >
      <div className="flex items-center gap-3">
        <div className="flex gap-1" role="group" aria-label="workspaces">
          {WORKSPACES.map((ws) => (
            <button
              key={ws}
              type="button"
              aria-pressed={workspace === ws}
              onClick={() => onWorkspace(ws)}
              className={`px-2 py-0.5 border transition-colors motion-reduce:transition-none focus-visible:border-accent ${
                workspace === ws ? 'border-accent text-accent' : 'border-stroke/40'
              }`}
            >
              {ws}
            </button>
          ))}
        </div>
        <span className="text-stroke/70">~ lars</span>
      </div>
      <div className="flex items-center gap-4">
        <a href="mailto:lato@digitect.io" aria-label="email" className="hover:text-accent focus-visible:text-accent">
          <Mail size={16} strokeWidth={1.5} aria-hidden="true" />
        </a>
        <a href="https://github.com/LarsLT" aria-label="github" className="hover:text-accent focus-visible:text-accent">
          {/* lucide dropped brand icons, the github mark stays hand drawn */}
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
            <path d="M8 1.5a6.5 6.5 0 0 0-2 12.7c.3 0 .4-.1.4-.3v-1.2c-1.8.4-2.2-.8-2.2-.8-.3-.8-.7-1-.7-1-.6-.4 0-.4 0-.4.7 0 1 .7 1 .7.6 1 1.6.7 2 .5 0-.4.2-.7.4-.9-1.4-.2-2.9-.7-2.9-3.2 0-.7.2-1.3.6-1.7 0-.2-.3-.9.1-1.8 0 0 .5-.2 1.8.7a6 6 0 0 1 3.2 0c1.2-.9 1.8-.7 1.8-.7.4.9.1 1.6.1 1.8.4.4.6 1 .6 1.7 0 2.5-1.5 3-2.9 3.2.2.2.4.6.4 1.2v1.9c0 .2.1.3.4.3A6.5 6.5 0 0 0 8 1.5Z" />
          </svg>
        </a>
        <time dateTime={now.toISOString()}>{formatClock(now)}</time>
      </div>
    </nav>
  );
}
```

- [ ] **Step 6: Full verification + commit**

```bash
npm run lint && npm run typecheck && npm run test -- --run && npm run build
git add frontend/src/Components/Bar
git commit -m "feat: add waybar style bar with workspaces and clock"
```

---

### Task 6: Placeholder content windows

**Files:**
- Create: `frontend/src/windows/placeholder.ts`, `frontend/src/windows/About.tsx`, `frontend/src/windows/Projects.tsx`, `frontend/src/windows/ProjectDetail.tsx`, `frontend/src/windows/Skills.tsx`, `frontend/src/windows/Cv.tsx`

**Interfaces:**
- Consumes: nothing from WM (content is WM-ignorant by design).
- Produces:

```ts
// placeholder.ts
export interface PlaceholderProject { slug: string; name: string; blurb: string; }
export const PLACEHOLDER_PROJECTS: readonly PlaceholderProject[];
// components
About(): JSX; Skills(): JSX; Cv(): JSX;
Projects({ onOpen }: { onOpen: (slug: string) => void }): JSX;
ProjectDetail({ slug }: { slug: string }): JSX;
```

- [ ] **Step 1: Implement `frontend/src/windows/placeholder.ts`**

```ts
export interface PlaceholderProject {
  slug: string;
  name: string;
  blurb: string;
}

export const PLACEHOLDER_PROJECTS: readonly PlaceholderProject[] = [
  { slug: 'esread', name: 'ESRead', blurb: 'E-reader companion. Placeholder blurb until the API lands.' },
  { slug: 'escam', name: 'ESCam', blurb: 'Camera project. Placeholder blurb until the API lands.' },
  { slug: 'buddy', name: 'Buddy', blurb: 'Assistant project. Placeholder blurb until the API lands.' },
  { slug: 'trading', name: 'Trading experiments', blurb: 'Market tinkering. Placeholder blurb until the API lands.' },
];
```

- [ ] **Step 2: Implement the five components**

`frontend/src/windows/About.tsx` (Logo import reuses the legacy component for now; it gets a TSX port in Task 10):

```tsx
import Logo from '../Components/Logo/Logo';

export default function About() {
  return (
    <div className="flex flex-col gap-4">
      <Logo />
      <h1 className="font-sans text-2xl">Hi, I'm Lars.</h1>
      <p className="max-w-prose text-sm text-stroke/80">
        I build things end to end: C++ backends, React frontends, and the odd embedded
        experiment. This site is a small window manager, built from scratch.
      </p>
    </div>
  );
}
```

`frontend/src/windows/Projects.tsx`:

```tsx
import { ChevronRight } from 'lucide-react';
import { PLACEHOLDER_PROJECTS } from './placeholder';

export default function Projects({ onOpen }: { onOpen: (slug: string) => void }) {
  return (
    <ul className="flex flex-col gap-2">
      {PLACEHOLDER_PROJECTS.map((p) => (
        <li key={p.slug}>
          <button
            type="button"
            onClick={() => onOpen(p.slug)}
            className="w-full border border-stroke/30 px-3 py-2 text-left transition-colors hover:border-accent focus-visible:border-accent motion-reduce:transition-none"
          >
            <span className="flex items-center gap-2 font-mono text-sm">
              <ChevronRight size={14} strokeWidth={1.5} aria-hidden="true" />
              {p.name}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
```

`frontend/src/windows/ProjectDetail.tsx`:

```tsx
import { PLACEHOLDER_PROJECTS } from './placeholder';

export default function ProjectDetail({ slug }: { slug: string }) {
  const project = PLACEHOLDER_PROJECTS.find((p) => p.slug === slug);
  if (!project) {
    return <p className="text-sm text-stroke/70">Unknown project.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <h2 className="font-sans text-xl">{project.name}</h2>
      <p className="max-w-prose text-sm text-stroke/80">{project.blurb}</p>
    </div>
  );
}
```

`frontend/src/windows/Skills.tsx`:

```tsx
const PLACEHOLDER_SKILLS = ['C++', 'React', 'TypeScript', 'PostgreSQL', 'Docker', 'Linux'];

export default function Skills() {
  return (
    <ul className="flex flex-wrap gap-2">
      {PLACEHOLDER_SKILLS.map((s) => (
        <li key={s} className="border border-stroke/30 px-2 py-1 font-mono text-xs">
          {s}
        </li>
      ))}
    </ul>
  );
}
```

`frontend/src/windows/Cv.tsx`:

```tsx
import { Download } from 'lucide-react';

export default function Cv() {
  return (
    <div className="flex h-full flex-col gap-3">
      <ol className="flex flex-col gap-2 text-sm">
        <li className="flex gap-3"><span className="font-mono text-stroke/60">2024-</span> Placeholder role, replaced by the API in phase 2.</li>
        <li className="flex gap-3"><span className="font-mono text-stroke/60">2022-24</span> Placeholder study entry.</li>
      </ol>
      <a
        href="/cv.pdf"
        className="mt-auto inline-block w-fit border border-stroke/40 px-3 py-2 font-mono text-xs transition-colors hover:border-accent focus-visible:border-accent motion-reduce:transition-none"
      >
        <Download size={14} strokeWidth={1.5} aria-hidden="true" />
        download PDF
      </a>
    </div>
  );
}
```

The PDF itself ships in phase 2; the dead link is acceptable behind placeholder data.

- [ ] **Step 3: Verify + commit**

```bash
npm run lint && npm run typecheck && npm run build
git add frontend/src/windows
git commit -m "feat: add placeholder content windows"
```

---

### Task 7: Desktop grid + design tokens + root swap

**Files:**
- Create: `frontend/src/Components/Desktop/Desktop.tsx`, `frontend/src/state/useContainerSize.ts`, `frontend/src/main.tsx`
- Modify: `frontend/tailwind.config.js`, `frontend/src/main.css`, `frontend/index.html`
- Delete: `frontend/src/main.jsx`

**Interfaces:**
- Consumes: everything from Tasks 2–6 (`computeLayout`, `visibleTiles`, `useWm`, `WmProvider`, `Window`, `Bar`, content components, `WINDOWS`).
- Produces: `Desktop(): JSX` as app root; Tailwind tokens `bg`, `stroke`, `accent`, fonts `mono`/`sans` used by every component.

- [ ] **Step 1: Add tokens to `frontend/tailwind.config.js`**

Replace `theme.extend` with (accent is a starting candidate, finalized in Task 10):

```js
  theme: {
    extend: {
      colors: {
        bg: '#0b0b10',
        stroke: '#e8e8ea',
        accent: '#5eead4',
      },
      fontFamily: {
        mono: ['ui-monospace', 'JetBrains Mono', 'monospace'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
```

- [ ] **Step 2: Rewrite `frontend/src/main.css`**

The legacy gradient body styling dies; legacy pages are unrendered after this task.

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

body {
  @apply bg-bg font-sans text-stroke;
}
```

- [ ] **Step 3: Implement `frontend/src/state/useContainerSize.ts`**

```ts
import { useEffect, useRef, useState } from 'react';
import type { Size } from '../wm/types';

export function useContainerSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<Size | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return { ref, size };
}
```

- [ ] **Step 4: Implement `frontend/src/Components/Desktop/Desktop.tsx`**

Mobile branch renders the same windows as stacked cards in DOM order; desktop positions them absolutely from `computeLayout`. Reflow animates via CSS transitions on the positioned wrapper, gated by `motion-reduce`.

```tsx
import Bar from '../Bar/Bar';
import Window from '../Window/Window';
import About from '../../windows/About';
import Cv from '../../windows/Cv';
import ProjectDetail from '../../windows/ProjectDetail';
import Projects from '../../windows/Projects';
import Skills from '../../windows/Skills';
import { useContainerSize } from '../../state/useContainerSize';
import { useWm, WmProvider } from '../../state/useWm';
import { visibleTiles } from '../../state/wmReducer';
import { computeLayout } from '../../wm/layout';
import { WINDOWS, type WindowId } from '../../wm/types';

function windowContent(id: WindowId, detailSlug: string | null, onOpen: (slug: string) => void) {
  switch (id) {
    case 'about':
      return <About />;
    case 'projects':
      return <Projects onOpen={onOpen} />;
    case 'detail':
      return detailSlug ? <ProjectDetail slug={detailSlug} /> : null;
    case 'skills':
      return <Skills />;
    case 'cv':
      return <Cv />;
    default:
      return null;
  }
}

function Workspace1() {
  const { state, dispatch } = useWm();
  const { ref, size } = useContainerSize<HTMLDivElement>();
  const tiles = visibleTiles(state);
  const rects = size ? computeLayout(tiles, size) : null;
  const onOpen = (slug: string) => dispatch({ type: 'OPEN_DETAIL', slug });
  const onFocus = (id: WindowId) => dispatch({ type: 'FOCUS', id });

  return (
    <div ref={ref} className="relative min-h-0 flex-1">
      {/* mobile: stacked cards, desktop: absolute rects from the layout core */}
      <div className="flex flex-col gap-4 p-4 md:hidden">
        {tiles.map((id) => (
          <div key={id}>
            <Window
              id={id}
              title={WINDOWS[id].title}
              focused={state.focused === id}
              onFocus={onFocus}
              onClose={WINDOWS[id].closable ? () => dispatch({ type: 'CLOSE_DETAIL' }) : undefined}
            >
              {windowContent(id, state.detailSlug, onOpen)}
            </Window>
          </div>
        ))}
      </div>
      <div className="hidden md:block">
        {rects &&
          tiles.map((id) => {
            const r = rects.get(id)!;
            return (
              <div
                key={id}
                className="absolute transition-all duration-300 ease-out motion-reduce:transition-none"
                style={{ transform: `translate(${r.x}px, ${r.y}px)`, width: r.w, height: r.h }}
              >
                <Window
                  id={id}
                  title={WINDOWS[id].title}
                  focused={state.focused === id}
                  onFocus={onFocus}
                  onClose={WINDOWS[id].closable ? () => dispatch({ type: 'CLOSE_DETAIL' }) : undefined}
                >
                  {windowContent(id, state.detailSlug, onOpen)}
                </Window>
              </div>
            );
          })}
      </div>
    </div>
  );
}

function Workspace2() {
  return (
    <section aria-label="map" className="flex flex-1 items-center justify-center p-8">
      <p className="max-w-prose border border-stroke/30 p-6 font-mono text-sm text-stroke/70">
        workspace 2 - the map lands in phase 4
      </p>
    </section>
  );
}

function DesktopInner() {
  const { state, dispatch } = useWm();
  return (
    <main className="flex h-dvh flex-col">
      <Bar workspace={state.workspace} onWorkspace={(ws) => dispatch({ type: 'SET_WORKSPACE', ws })} />
      {state.workspace === 1 ? <Workspace1 /> : <Workspace2 />}
    </main>
  );
}

export default function Desktop() {
  return (
    <WmProvider>
      <DesktopInner />
    </WmProvider>
  );
}
```

Note for the implementer: `style` with computed transform/width/height is the allowed inline-style case, the values are genuinely runtime-computed.

- [ ] **Step 5: Create `frontend/src/main.tsx`, delete `frontend/src/main.jsx`, update `frontend/index.html`**

`frontend/src/main.tsx`:

```tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './main.css';
import Desktop from './Components/Desktop/Desktop';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Desktop />
  </StrictMode>,
);
```

```bash
git rm frontend/src/main.jsx
```

In `frontend/index.html`: change the script tag to `/src/main.tsx` and delete the font-awesome CDN `<link>` line (legacy-only, violates the no-CDN rule; legacy pages are unrendered from this commit).

- [ ] **Step 6: Manual check**

Run: `npm run dev` — verify: bar with [1][2] + clock, four tiles in the two-column template, clicking a project opens the detail tile with animated reflow, ✕ on detail closes it, workspace 2 shows the placeholder, narrow viewport stacks cards. Stop the server.

- [ ] **Step 7: Full verification + commit**

```bash
npm run lint && npm run typecheck && npm run test -- --run && npm run build
git add -A frontend
git commit -m "feat: mount desktop shell with tiled grid and mobile stacking"
```

---

### Task 8: Keyboard flow + mobile detail adjacency

**Files:**
- Modify: `frontend/src/Components/Desktop/Desktop.tsx` (Workspace1), `frontend/src/state/wmReducer.ts` (visibleTiles)
- Test: extend `frontend/src/state/wmReducer.test.ts`

**Interfaces:**
- Consumes: Task 3 reducer, Task 7 Desktop.
- Produces: `Escape` closes the detail tile from anywhere inside it; `visibleTiles` returns detail directly after projects (mobile stack adjacency, user-reported); opened detail scrolls into view on mobile.

- [ ] **Step 1: Update the visible-tiles test for mobile adjacency (RED first)**

User-reported on a phone: the detail card opened at the bottom of the stack, far from the projects list that opened it. Detail must sit directly after projects. In `frontend/src/state/wmReducer.test.ts`, change the derives-visible-tiles expectation to:

```ts
  it('derives visible tiles with detail directly after projects', () => {
    expect(visibleTiles(initialWmState)).toEqual(['about', 'projects', 'skills', 'cv']);
    const s = wmReducer(initialWmState, { type: 'OPEN_DETAIL', slug: 'esread' });
    expect(visibleTiles(s)).toEqual(['about', 'projects', 'detail', 'skills', 'cv']);
  });
```

Also add the escape-path invariant:

```ts
  it('close is a no-op when no detail is open', () => {
    const s = wmReducer(initialWmState, { type: 'CLOSE_DETAIL' });
    expect(s).toEqual({ ...initialWmState, focused: 'projects' });
  });
```

Run: `npm run test -- --run` — the adjacency test FAILS (current order has detail last); the escape test passes already.

- [ ] **Step 1b: Make it green in `frontend/src/state/wmReducer.ts`**

```ts
export function visibleTiles(state: WmState): readonly WindowId[] {
  return state.detailSlug ? ['about', 'projects', 'detail', 'skills', 'cv'] : BASE_TILES;
}
```

Desktop templates match by set, order-insensitive, so the grid is unaffected; only the mobile DOM/stack order changes. Run: `npm run test -- --run` — all PASS.

- [ ] **Step 1c: Scroll the opened detail into view on mobile**

In `Workspace1` (Desktop.tsx), add a ref and effect:

```tsx
  const detailCardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (state.detailSlug && detailCardRef.current) {
      const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      detailCardRef.current.scrollIntoView({ behavior: instant ? 'auto' : 'smooth', block: 'nearest' });
    }
  }, [state.detailSlug]);
```

Attach `ref={id === 'detail' ? detailCardRef : undefined}` on the mobile card wrapper div. Add `useEffect, useRef` to the react import.

- [ ] **Step 1d: Render only one breakpoint branch (review finding)**

Task 7's review flagged that both branches stay mounted (`md:hidden` / `hidden md:block` are CSS-only), so every window mounts twice; in phase 2 that doubles API fetches. Replace the CSS-only split with a `matchMedia` conditional render. Add to `Workspace1`:

```tsx
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia('(min-width: 768px)').matches);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
```

Then render `{!isDesktop && (mobile branch)}` and `{isDesktop && (desktop branch)}` instead of the `md:hidden`/`hidden md:block` wrappers (drop those classes; keep the inner markup identical). `useState` joins the react import. The scrollIntoView effect from Step 1c now only ever sees the mobile branch mounted.

- [ ] **Step 2: Add Escape handling in `Workspace1`**

Inside `Workspace1`, add:

```tsx
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && state.detailSlug) {
      dispatch({ type: 'CLOSE_DETAIL' });
    }
  };
```

and spread `onKeyDown={onKeyDown}` on the outer `div` (both branches keep working; the handler lives on the container).

- [ ] **Step 3: Manual check**

`npm run dev`: open a project, press Escape inside the detail window, it closes and projects regains the accent border. Tab walks bar → about → projects → skills → cv in order. In a narrow viewport (devtools mobile emulation), tapping a project scrolls the detail card, sitting directly under projects, into view.

- [ ] **Step 4: Full verification + commit**

```bash
npm run lint && npm run typecheck && npm run test -- --run && npm run build
git add frontend/src
git commit -m "feat: add escape close and mobile detail adjacency"
```

---

### Task 9: Staggered draw-in on first load

**Files:**
- Modify: `frontend/src/Components/Window/Window.css`, `frontend/src/Components/Desktop/Desktop.tsx`

**Interfaces:**
- Consumes: Task 4 chrome, Task 7 grid.
- Produces: windows draw in staggered on mount (index order), instant under reduced motion.

- [ ] **Step 1: Stagger via CSS variable**

In `Window.css` change the animation line to use a delay variable:

```css
    animation: wm-window-in 500ms ease-out both;
    animation-delay: var(--wm-stagger, 0ms);
```

In `Workspace1` (desktop branch), pass the index when mapping tiles:

```tsx
            style={{
              transform: `translate(${r.x}px, ${r.y}px)`,
              width: r.w,
              height: r.h,
              '--wm-stagger': `${tiles.indexOf(id) * 120}ms`,
            } as React.CSSProperties}
```

Apply the same `'--wm-stagger'` style (without transform sizing) on the mobile card wrappers.

- [ ] **Step 2: Manual check**

`npm run dev`: reload — tiles draw in one after another. Emulate reduced motion in devtools (rendering tab) — everything appears instantly, no animation.

- [ ] **Step 3: Full verification + commit**

```bash
npm run lint && npm run typecheck && npm run test -- --run && npm run build
git add frontend/src
git commit -m "feat: stagger window draw-in on first load"
```

---

### Task 10: Visual pass (frontend-design skill) + fonts + accent decision

**Files:**
- Create: `frontend/src/fonts/` (woff2 files), `frontend/src/Components/Logo/Logo.tsx`
- Modify: `frontend/src/main.css` (font-face), `frontend/tailwind.config.js` (final accent), `frontend/src/windows/About.tsx` (Logo import), any chrome styling refinements
- Delete: `frontend/src/Components/Logo/Logo.jsx`, `frontend/src/Components/Logo/Logo.css`

**Interfaces:**
- Consumes: the whole shell from Tasks 1–9.
- Produces: final phase 1 look. Accent token finalized and AA-verified. Self-hosted fonts. Logo as animated TSX component with stroke draw-in.

- [ ] **Step 1: Invoke the frontend-design skill**

REQUIRED: load `frontend-design:frontend-design` before touching any styling in this task. It steers the pass away from default-looking output. Design inputs: DESIGN.md "Visual language" section, the logo's monoline stroke style, the riced-Hyprland reference.

- [ ] **Step 2: Self-host fonts**

Download latin woff2 subsets (regular + bold/semibold) into `frontend/src/fonts/`:

```bash
curl -L -o /tmp/jbmono.zip "https://gwfh.mranftl.com/api/fonts/jetbrains-mono?download=zip&subsets=latin&variants=regular,700&formats=woff2"
curl -L -o /tmp/inter.zip "https://gwfh.mranftl.com/api/fonts/inter?download=zip&subsets=latin&variants=regular,600&formats=woff2"
unzip -o /tmp/jbmono.zip -d frontend/src/fonts && unzip -o /tmp/inter.zip -d frontend/src/fonts
```

Add `@font-face` blocks to `main.css` (one per file, `font-display: swap`, relative `url('./fonts/...')`), and update the Tailwind `fontFamily` tokens so `JetBrains Mono` and `Inter` lead the stacks. If the download fails (offline), keep system stacks and note it in the task report; do not add a font CDN.

- [ ] **Step 3: Port the logo to TSX with draw-in**

Create `frontend/src/Components/Logo/Logo.tsx`: same 12 `<path>` elements and viewBox as the legacy `Logo.jsx`, `stroke="currentColor"` instead of hardcoded white, sized via className prop default `h-16 w-16`. Add stroke draw-in: each path gets `pathLength={1}` and CSS (`Window.css` stays untouched; use a `Logo.css` replacement only if utilities cannot express it, expected: they cannot, keyframes again):

```css
@media (prefers-reduced-motion: no-preference) {
  .logo-draw path {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation: logo-draw 1s ease-out forwards;
  }
  @keyframes logo-draw {
    to { stroke-dashoffset: 0; }
  }
}
```

Update `About.tsx` to import the new component; `git rm` the legacy `Logo.jsx`/`Logo.css`.

- [ ] **Step 4: Decide the accent**

Candidates evaluated against `bg #0b0b10` (or the refined bg the design pass picks): teal `#5eead4`, amber `#fbbf24`, or a hue the design pass argues for. Requirement: focused-border and accent text pass WCAG AA against the background (checked with a contrast tool, ratio recorded in the commit message body is not allowed — record it in the PR description instead). Update `tailwind.config.js` `accent` once. This closes the spec's open question.

- [ ] **Step 5: Chrome refinement sweep**

With the skill loaded: title bar weight, border opacities, gap feel against real content, focus glow (subtle `box-shadow` in accent, motion-safe), both breakpoint ends (F5). No layout-template changes here; templates changed only if the design pass shows a slot genuinely failing, and then `layout.test.ts` expectations update in the same commit.

- [ ] **Step 6: Manual check both ends + reduced motion**

`npm run dev`: desktop grid, mobile stack, reduced-motion emulation, keyboard walk. Everything per DESIGN.md visual language.

- [ ] **Step 7: Full verification + commit**

```bash
npm run lint && npm run typecheck && npm run test -- --run && npm run build
git add -A frontend
git commit -m "feat: visual pass with self-hosted fonts and final accent"
```

---

### Task 11: Wrap-up

**Files:**
- Modify: `.claude/dev/active/website-remake/PLAN.md` (tick phase 1), `.claude/dev/active/website-remake/DESIGN.md` (record accent decision under Visual language)

- [ ] **Step 1: Full verification suite, fresh**

```bash
cd frontend && npm run lint && npm run typecheck && npm run test -- --run && npm run build
```

All green, state it with output in the report (verification rule 8).

- [ ] **Step 2: Update the plan docs**

Tick the phase 1 checkbox in `PLAN.md`; replace the accent open-question line in `DESIGN.md` with the decided value.

```bash
git add .claude/dev/active/website-remake
git commit -m "docs: record phase 1 completion and accent decision"
```

- [ ] **Step 3: Hand to the human**

Never push. Ask Lars to push `feat/wm-shell`; after it is on the remote, open the PR into `development` with `gh pr create` (plain body, no attribution). Request review per the git rules.

---

## Self-Review Notes

- Spec coverage (phase 1 scope from DESIGN.md): TS setup ✓ (T1), wm core ✓ (T2–T3), chrome ✓ (T4), Desktop ✓ (T7), Bar ✓ (T5), placeholder content ✓ (T6), mobile stacking ✓ (T7), motion + reduced motion ✓ (T4, T9, T10), visual pass + accent ✓ (T10).
- Not in phase 1 by design: terminal window and floating layer (phase 3), pop-out (phase 4), api client and real data (phase 2), hash deep links (phase 2, they need real slugs), router removal from package.json (phase 2 with legacy deletion — this phase only unmounts it).
- Type consistency: `computeLayout(tiled, container)`, `visibleTiles(state)`, `WmState {detailSlug, focused, workspace}`, token names `bg/stroke/accent` used identically across tasks.
