import { SquareArrowOutUpRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import Bar from '../Bar/Bar';
import Seams from '../Seams/Seams';
import SpatialLines from './SpatialLines';
import Terminal from '../Terminal/Terminal';
import Window from '../Window/Window';
import About from '../../windows/About';
import Cv from '../../windows/Cv';
import MapWindow from '../../windows/Map';
import ProjectDetail from '../../windows/ProjectDetail';
import Projects from '../../windows/Projects';
import Skills from '../../windows/Skills';
import { useContainerSize } from '../../state/useContainerSize';
import { useIsDesktop } from '../../state/useIsDesktop';
import { usePrefersReducedMotion } from '../../state/usePrefersReducedMotion';
import { useWorld, type World } from '../../state/useWorld';
import { WmProvider } from '../../state/WmProvider';
import { useWm } from '../../state/wmContext';
import {
  tiledDetail,
  tiledWindows,
  visibleWindows,
} from '../../state/wmReducer';
import type { CommandActions } from '../../terminal/types';
import {
  clampSize,
  clampToContainer,
  dragTo,
  resizeTo,
  type DragOrigin,
  type ResizeOrigin,
} from '../../wm/drag';
import { seamsFor } from '../../wm/seams';
import { readHashSlug, writeHashSlug } from '../../wm/hash';
import { popOut, readPopMode } from '../../wm/world/popout';
import { spatialLinesAllowed } from '../../wm/world/tiers';
import { nearestSlot, tileLayout } from '../../wm/layout';
import type { DragHandle } from '../Window/Window';
import {
  detailSlugOf,
  windowMeta,
  type Rect,
  type WindowId,
} from '../../wm/types';

// a popped out window lands this far off its old tile, so it reads as loose
const FLOAT_OFFSET = 12;

// ctrl and an arrow nudge a floating window by this many pixels
const KEY_RESIZE_STEP = 24;

const RESIZE_KEYS: Record<string, { w: number; h: number } | undefined> = {
  ArrowRight: { w: KEY_RESIZE_STEP, h: 0 },
  ArrowLeft: { w: -KEY_RESIZE_STEP, h: 0 },
  ArrowDown: { w: 0, h: KEY_RESIZE_STEP },
  ArrowUp: { w: 0, h: -KEY_RESIZE_STEP },
};

function windowContent(
  id: WindowId,
  actions: CommandActions,
  focusInput: boolean,
  onOpen: (slug: string) => void,
) {
  const slug = detailSlugOf(id);
  if (slug) {
    return <ProjectDetail slug={slug} />;
  }

  switch (id) {
    case 'about':
      return <About />;
    case 'projects':
      return <Projects onOpen={onOpen} />;
    case 'skills':
      return <Skills />;
    case 'cv':
      return <Cv />;
    case 'terminal':
      // the wm focusing the terminal means the caret belongs there
      return <Terminal actions={actions} focusInput={focusInput} />;
    default:
      return null;
  }
}

function Workspace1() {
  const { state, dispatch } = useWm();
  const { ref, size } = useContainerSize<HTMLDivElement>();
  const windows = visibleWindows(state);
  const tiled = tiledWindows(state);
  const layout = size
    ? tileLayout(windows, tiled, size, state.splits, state.placement)
    : null;
  const seams = seamsFor(windows, state.splits);
  const openDetail = tiledDetail(state);
  const onOpen = (slug: string) => dispatch({ type: 'OPEN_DETAIL', slug });
  const onFocus = (id: WindowId) => dispatch({ type: 'FOCUS', id });
  const detailCardRef = useRef<HTMLDivElement | null>(null);
  const detailSectionRef = useRef<HTMLElement | null>(null);
  const projectsSectionRef = useRef<HTMLElement | null>(null);
  const isFirstRender = useRef(true);
  const sectionRef = (id: WindowId) => {
    if (detailSlugOf(id)) {
      return detailSectionRef;
    }
    return id === 'projects' ? projectsSectionRef : undefined;
  };
  const isDesktop = useIsDesktop();

  const actions: CommandActions = useMemo(
    () => ({
      openProject: (slug: string) => dispatch({ type: 'OPEN_DETAIL', slug }),
      setWorkspace: (ws) => dispatch({ type: 'SET_WORKSPACE', ws }),
    }),
    [dispatch],
  );

  const [popBlocked, setPopBlocked] = useState(false);
  const [seamDragging, setSeamDragging] = useState(false);
  const dragOrigin = useRef<DragOrigin | null>(null);
  const resizeOrigin = useRef<ResizeOrigin | null>(null);

  const floatingRect = (id: WindowId): Rect | null => {
    const window = state.floating[id];
    if (!window || !size) {
      return null;
    }
    const windowSize = clampSize(window.size, size);
    const pos = clampToContainer(window.pos, windowSize, size);
    return { ...pos, ...windowSize };
  };

  // a popped out window starts exactly where its tile was, so nothing jumps
  const onFloatWindow = (id: WindowId) => {
    const from = layout?.rects.get(id);
    if (!from || !size || !layout) {
      return;
    }
    const home =
      Object.entries(layout.occupants).find(([, who]) => who === id)?.[0] ??
      null;
    dispatch({
      type: 'FLOAT_WINDOW',
      id,
      pos: { x: from.x + FLOAT_OFFSET, y: from.y + FLOAT_OFFSET },
      size: clampSize({ w: from.w, h: from.h }, size),
      home,
    });
  };

  const onTileWindow = (id: WindowId) => {
    const rect = floatingRect(id);
    if (!rect || !layout) {
      return;
    }
    const slot = nearestSlot(layout.slots, rect);
    if (!slot) {
      return;
    }
    dispatch({
      type: 'TILE_WINDOW',
      id,
      slot,
      displaced: layout.occupants[slot],
    });
  };

  const dragHandleFor = (id: WindowId): DragHandle | undefined => {
    const rect = floatingRect(id);
    if (!rect || !size) {
      return undefined;
    }
    const windowSize = { w: rect.w, h: rect.h };
    return {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        dragOrigin.current = {
          pointer: { x: e.clientX, y: e.clientY },
          window: { x: rect.x, y: rect.y },
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        dispatch({ type: 'FOCUS', id });
      },
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        if (!dragOrigin.current) {
          return;
        }
        dispatch({
          type: 'MOVE_WINDOW',
          id,
          pos: dragTo(
            dragOrigin.current,
            { x: e.clientX, y: e.clientY },
            windowSize,
            size,
          ),
        });
      },
      onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
        dragOrigin.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      },
    };
  };

  const resizeGripFor = (id: WindowId): DragHandle | undefined => {
    const rect = floatingRect(id);
    if (!rect || !size) {
      return undefined;
    }
    return {
      onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
        resizeOrigin.current = {
          pointer: { x: e.clientX, y: e.clientY },
          size: { w: rect.w, h: rect.h },
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        dispatch({ type: 'FOCUS', id });
      },
      onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
        if (!resizeOrigin.current) {
          return;
        }
        dispatch({
          type: 'RESIZE_WINDOW',
          id,
          size: resizeTo(
            resizeOrigin.current,
            { x: e.clientX, y: e.clientY },
            { x: rect.x, y: rect.y },
            size,
          ),
        });
      },
      onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
        resizeOrigin.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      },
    };
  };

  // the grip is pointer only, so the keyboard gets ctrl and an arrow instead
  const onFloatingKeyDown = (id: WindowId) => (e: React.KeyboardEvent) => {
    const rect = floatingRect(id);
    if (!e.ctrlKey || !size || !rect) {
      return;
    }
    const step = RESIZE_KEYS[e.key];
    if (!step) {
      return;
    }
    e.preventDefault();
    dispatch({
      type: 'RESIZE_WINDOW',
      id,
      size: clampSize({ w: rect.w + step.w, h: rect.h + step.h }, size),
    });
  };

  // opening or closing a tile is not a click, so the browser's focus has to be
  // moved to match the wm's idea of what is focused
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const target = openDetail
      ? detailSectionRef.current
      : projectsSectionRef.current;
    target?.focus();
  }, [openDetail]);

  useEffect(() => {
    if (openDetail && detailCardRef.current) {
      const instant = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      detailCardRef.current.scrollIntoView({
        behavior: instant ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  }, [openDetail]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && openDetail) {
      dispatch({ type: 'CLOSE_DETAIL' });
    }
  };

  const contentFor = (id: WindowId) =>
    windowContent(id, actions, state.focused === id, onOpen);

  const chromeFor = (id: WindowId) => {
    const meta = windowMeta(id);
    const slug = detailSlugOf(id);
    return {
      id,
      title: meta.title,
      focused: state.focused === id,
      onFocus,
      onClose: meta.closable
        ? () => dispatch({ type: 'CLOSE_DETAIL', slug: slug ?? undefined })
        : undefined,
      onPopOut: meta.poppable ? () => setPopBlocked(!popOut(id).ok) : undefined,
    };
  };

  return (
    <div ref={ref} className="relative min-h-0 flex-1" onKeyDown={onKeyDown}>
      {/* mobile: one stack, nothing floats and nothing resizes */}
      {!isDesktop && (
        <div className="flex flex-col gap-4 p-4">
          {windows.map((id) => (
            <div
              key={id}
              ref={detailSlugOf(id) ? detailCardRef : undefined}
              className={id === 'terminal' ? 'h-72' : undefined}
              style={
                {
                  '--wm-stagger': `${windows.indexOf(id) * 120}ms`,
                } as React.CSSProperties
              }
            >
              <Window
                ref={sectionRef(id)}
                {...chromeFor(id)}
                onPopOut={undefined}
              >
                {contentFor(id)}
              </Window>
            </div>
          ))}
        </div>
      )}
      {isDesktop && (
        <div>
          {layout &&
            tiled.map((id) => {
              const r = layout.rects.get(id);
              if (!r) {
                return null;
              }
              return (
                <div
                  key={id}
                  className={`absolute ${
                    seamDragging
                      ? ''
                      : 'transition-all duration-300 ease-out motion-reduce:transition-none'
                  }`}
                  style={
                    {
                      transform: `translate(${r.x}px, ${r.y}px)`,
                      width: r.w,
                      height: r.h,
                      '--wm-stagger': `${windows.indexOf(id) * 120}ms`,
                    } as React.CSSProperties
                  }
                >
                  <Window
                    ref={sectionRef(id)}
                    {...chromeFor(id)}
                    onFloat={() => onFloatWindow(id)}
                  >
                    {contentFor(id)}
                  </Window>
                </div>
              );
            })}
          {size && seams.length > 0 && (
            <Seams
              seams={seams}
              container={size}
              containerRef={ref}
              onResize={(id, at) => dispatch({ type: 'RESIZE_SEAM', id, at })}
              onDragging={setSeamDragging}
            />
          )}
          {windows.map((id) => {
            const rect = floatingRect(id);
            if (!rect) {
              return null;
            }
            return (
              // no transition here: a dragged window has to track the pointer
              <div
                key={`floating-${id}`}
                className="absolute z-20"
                onKeyDown={onFloatingKeyDown(id)}
                style={
                  {
                    transform: `translate(${rect.x}px, ${rect.y}px)`,
                    width: rect.w,
                    height: rect.h,
                  } as React.CSSProperties
                }
              >
                <Window
                  {...chromeFor(id)}
                  ref={sectionRef(id)}
                  dragHandle={dragHandleFor(id)}
                  resizeGrip={resizeGripFor(id)}
                  onTile={() => onTileWindow(id)}
                >
                  {contentFor(id)}
                </Window>
              </div>
            );
          })}
          {popBlocked && (
            <p
              role="status"
              className="absolute bottom-2 left-2 font-mono text-xs text-stroke/70"
            >
              the browser blocked the second window. allow popups for this site,
              then try again.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
function Workspace2({ world }: { world: World }) {
  const { dispatch } = useWm();
  const isDesktop = useIsDesktop();
  const [popBlocked, setPopBlocked] = useState(false);

  const onPopOutMap = () => setPopBlocked(!popOut('map').ok);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:flex-row">
      <section aria-label="map" className="min-h-0 flex-1">
        <Window
          id="map"
          title="map"
          focused
          onFocus={(id) => dispatch({ type: 'FOCUS', id })}
          onPopOut={isDesktop && world.supported ? onPopOutMap : undefined}
        >
          <MapWindow selection={world.selection} onSelect={world.select} />
        </Window>
      </section>

      <aside className="shrink-0 border border-stroke/30 p-4 font-mono text-xs lg:w-72">
        <h2 className="mb-2 text-sm lowercase">two windows</h2>
        {!isDesktop || !world.supported ? (
          <p className="text-stroke/70">
            the two-window map wants a PC. the map itself works here: pick a
            project or a technology to light up what it connects to.
          </p>
        ) : (
          <>
            <p className="mb-3 text-stroke/70">
              open the map in a second browser window and drag them side by
              side. both stay in sync: pick a node in one and the other follows.
            </p>
            <button
              type="button"
              onClick={onPopOutMap}
              className="inline-flex w-full items-center justify-center gap-2 border border-stroke/40 px-3 py-2 transition-colors hover:border-accent focus-visible:border-accent motion-reduce:transition-none"
            >
              <SquareArrowOutUpRight
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              open in a second window
            </button>
            {popBlocked && (
              <p role="status" className="mt-2 text-stroke/70">
                the browser blocked it. allow popups for this site, then try
                again.
              </p>
            )}
            <p className="mt-3 text-stroke/50">
              {world.peers.length === 0
                ? 'no second window yet'
                : `connected: ${world.peers.length + 1} windows, ${world.tier}`}
            </p>
            {world.tier !== 'T2' && (
              <label className="mt-3 flex items-start gap-2 text-stroke/70">
                <input
                  type="checkbox"
                  checked={world.bogusCoords}
                  onChange={(e) => world.setBogusCoords(e.target.checked)}
                  className="mt-0.5 accent-accent"
                />
                <span>
                  my window positions are wrong. some Wayland browsers report a
                  fake screen position, which breaks the lines between windows
                  but not the sync.
                </span>
              </label>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

function DesktopInner() {
  const { state, dispatch } = useWm();
  const world = useWorld('main');
  const reducedMotion = usePrefersReducedMotion();

  // picking a project anywhere, including in the popped-out map, opens its tile
  useEffect(() => {
    if (world.selection?.kind === 'project') {
      dispatch({ type: 'OPEN_DETAIL', slug: world.selection.id });
    }
  }, [world.selection, dispatch]);

  // the url follows the project in the grid, and editing it by hand still works
  const inGrid = tiledDetail(state);
  useEffect(() => {
    writeHashSlug(inGrid);
  }, [inGrid]);

  useEffect(() => {
    const onHashChange = () => {
      const slug = readHashSlug();
      dispatch(slug ? { type: 'OPEN_DETAIL', slug } : { type: 'CLOSE_DETAIL' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [dispatch]);

  return (
    <main className="flex h-dvh flex-col">
      <Bar
        workspace={state.workspace}
        onWorkspace={(ws) => dispatch({ type: 'SET_WORKSPACE', ws })}
        terminalFocused={state.focused === 'terminal'}
        onTerminal={() => dispatch({ type: 'FOCUS', id: 'terminal' })}
      />
      {state.workspace === 1 ? <Workspace1 /> : <Workspace2 world={world} />}
      <SpatialLines
        peers={world.peers}
        enabled={spatialLinesAllowed(world.tier, reducedMotion)}
      />
    </main>
  );
}

// A popped-out window is a whole page: no bar, no grid, and it fetches its own
// data, so closing the window it came from cannot empty it.
function PopMode({ id }: { id: WindowId }) {
  const world = useWorld('pop');
  const reducedMotion = usePrefersReducedMotion();
  const actions: CommandActions = useMemo(
    () => ({ openProject: () => {}, setWorkspace: () => {} }),
    [],
  );

  return (
    <main className="h-dvh p-4">
      <Window id={id} title={windowMeta(id).title} focused onFocus={() => {}}>
        {id === 'map' ? (
          <MapWindow selection={world.selection} onSelect={world.select} />
        ) : (
          <Terminal actions={actions} focusInput />
        )}
      </Window>
      <SpatialLines
        peers={world.peers}
        enabled={spatialLinesAllowed(world.tier, reducedMotion)}
      />
    </main>
  );
}

export default function Desktop() {
  const popped = readPopMode();
  if (popped) {
    return <PopMode id={popped} />;
  }

  return (
    <WmProvider>
      <DesktopInner />
    </WmProvider>
  );
}
