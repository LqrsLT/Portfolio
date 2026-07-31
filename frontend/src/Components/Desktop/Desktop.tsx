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
import { visibleTiles } from '../../state/wmReducer';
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
import { computeLayout, terminalSlot } from '../../wm/layout';
import { WINDOWS, type WindowId } from '../../wm/types';

// ctrl and an arrow nudge the terminal by this many pixels
const KEY_RESIZE_STEP = 24;

function windowContent(
  id: WindowId,
  detailSlug: string | null,
  onOpen: (slug: string) => void,
) {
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
  const rects = size ? computeLayout(tiles, size, state.splits) : null;
  const seams = seamsFor(tiles, state.splits);
  const onOpen = (slug: string) => dispatch({ type: 'OPEN_DETAIL', slug });
  const onFocus = (id: WindowId) => dispatch({ type: 'FOCUS', id });
  const detailCardRef = useRef<HTMLDivElement | null>(null);
  const detailSectionRef = useRef<HTMLElement | null>(null);
  const projectsSectionRef = useRef<HTMLElement | null>(null);
  const isFirstRender = useRef(true);
  const sectionRef = (id: WindowId) => {
    if (id === 'detail') {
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
  const onPopOutTerminal = () => setPopBlocked(!popOut('terminal').ok);
  const slot = size ? terminalSlot(tiles, size, state.splits) : null;
  // a resized terminal keeps its size, the reserved slot only sets the default
  const termSize =
    size && slot
      ? state.terminalSize
        ? clampSize(state.terminalSize, size)
        : { w: slot.w, h: slot.h }
      : null;
  // a window dragged to the far edge has to come back when the desktop shrinks
  const termPos =
    size && slot && termSize
      ? state.terminalPos
        ? clampToContainer(state.terminalPos, termSize, size)
        : { x: slot.x, y: slot.y }
      : null;
  const dragOrigin = useRef<DragOrigin | null>(null);
  const resizeOrigin = useRef<ResizeOrigin | null>(null);

  const dragHandle =
    size && termPos && termSize
      ? {
          onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
            dragOrigin.current = {
              pointer: { x: e.clientX, y: e.clientY },
              window: termPos,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
            dispatch({ type: 'FOCUS', id: 'terminal' });
          },
          onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
            if (!dragOrigin.current) {
              return;
            }
            dispatch({
              type: 'MOVE_TERMINAL',
              pos: dragTo(
                dragOrigin.current,
                { x: e.clientX, y: e.clientY },
                termSize,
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
        }
      : undefined;

  const resizeGrip =
    size && termPos && termSize
      ? {
          onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
            resizeOrigin.current = {
              pointer: { x: e.clientX, y: e.clientY },
              size: termSize,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
            dispatch({ type: 'FOCUS', id: 'terminal' });
          },
          onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
            if (!resizeOrigin.current) {
              return;
            }
            dispatch({
              type: 'RESIZE_TERMINAL',
              size: resizeTo(
                resizeOrigin.current,
                { x: e.clientX, y: e.clientY },
                termPos,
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
        }
      : undefined;

  // the grip is pointer only, so the keyboard gets ctrl and an arrow instead
  const onTerminalKeyDown = (e: React.KeyboardEvent) => {
    if (!e.ctrlKey || !size || !termSize) {
      return;
    }
    const step =
      e.key === 'ArrowRight'
        ? { w: KEY_RESIZE_STEP, h: 0 }
        : e.key === 'ArrowLeft'
          ? { w: -KEY_RESIZE_STEP, h: 0 }
          : e.key === 'ArrowDown'
            ? { w: 0, h: KEY_RESIZE_STEP }
            : e.key === 'ArrowUp'
              ? { w: 0, h: -KEY_RESIZE_STEP }
              : null;
    if (!step) {
      return;
    }
    e.preventDefault();
    dispatch({
      type: 'RESIZE_TERMINAL',
      size: clampSize({ w: termSize.w + step.w, h: termSize.h + step.h }, size),
    });
  };

  // opening or closing a tile is not a click, so the browser's focus has to be
  // moved to match the wm's idea of what is focused
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const target = state.detailSlug
      ? detailSectionRef.current
      : projectsSectionRef.current;
    target?.focus();
  }, [state.detailSlug]);

  useEffect(() => {
    if (state.detailSlug && detailCardRef.current) {
      const instant = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      detailCardRef.current.scrollIntoView({
        behavior: instant ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  }, [state.detailSlug]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && state.detailSlug) {
      dispatch({ type: 'CLOSE_DETAIL' });
    }
  };

  return (
    <div ref={ref} className="relative min-h-0 flex-1" onKeyDown={onKeyDown}>
      {/* mobile: stacked cards, desktop: absolute rects from the layout core */}
      {!isDesktop && (
        <div className="flex flex-col gap-4 p-4">
          {tiles.map((id) => (
            <div
              key={id}
              ref={id === 'detail' ? detailCardRef : undefined}
              style={
                {
                  '--wm-stagger': `${tiles.indexOf(id) * 120}ms`,
                } as React.CSSProperties
              }
            >
              <Window
                key={id === 'detail' ? `detail-${state.detailSlug}` : id}
                ref={sectionRef(id)}
                id={id}
                title={WINDOWS[id].title}
                focused={state.focused === id}
                onFocus={onFocus}
                onClose={
                  WINDOWS[id].closable
                    ? () => dispatch({ type: 'CLOSE_DETAIL' })
                    : undefined
                }
              >
                {windowContent(id, state.detailSlug, onOpen)}
              </Window>
            </div>
          ))}
          {/* narrow screens get it folded away rather than floating, but it
              still starts open and stays in the stack */}
          <details
            open
            className="wm-window border border-stroke/30"
            style={
              {
                '--wm-stagger': `${tiles.length * 120}ms`,
              } as React.CSSProperties
            }
          >
            <summary className="cursor-pointer border-b border-inherit px-3 py-1 font-mono text-xs lowercase tracking-wide marker:text-accent">
              terminal
            </summary>
            <div className="h-64 p-4">
              <Terminal actions={actions} />
            </div>
          </details>
        </div>
      )}
      {isDesktop && (
        <div>
          {rects &&
            tiles.map((id) => {
              const r = rects.get(id)!;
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
                      '--wm-stagger': `${tiles.indexOf(id) * 120}ms`,
                    } as React.CSSProperties
                  }
                >
                  <Window
                    key={id === 'detail' ? `detail-${state.detailSlug}` : id}
                    ref={sectionRef(id)}
                    id={id}
                    title={WINDOWS[id].title}
                    focused={state.focused === id}
                    onFocus={onFocus}
                    onClose={
                      WINDOWS[id].closable
                        ? () => dispatch({ type: 'CLOSE_DETAIL' })
                        : undefined
                    }
                  >
                    {windowContent(id, state.detailSlug, onOpen)}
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
          {termPos && termSize && (
            // no transition here: a dragged window has to track the pointer
            <div
              className="absolute"
              onKeyDown={onTerminalKeyDown}
              style={
                {
                  transform: `translate(${termPos.x}px, ${termPos.y}px)`,
                  width: termSize.w,
                  height: termSize.h,
                } as React.CSSProperties
              }
            >
              <Window
                id="terminal"
                title="terminal"
                focused={state.focused === 'terminal'}
                onFocus={onFocus}
                dragHandle={dragHandle}
                onPopOut={onPopOutTerminal}
                resizeGrip={resizeGrip}
                steady
              >
                {/* the wm focusing the terminal means the caret belongs there */}
                <Terminal
                  actions={actions}
                  focusInput={state.focused === 'terminal'}
                />
              </Window>
              {popBlocked && (
                <p
                  role="status"
                  className="mt-1 font-mono text-xs text-stroke/70"
                >
                  the browser blocked the second window. allow popups for this
                  site, then try again.
                </p>
              )}
            </div>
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

  // the url follows the open detail tile, and editing it by hand still works
  useEffect(() => {
    writeHashSlug(state.detailSlug);
  }, [state.detailSlug]);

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
      <Window id={id} title={WINDOWS[id].title} focused onFocus={() => {}}>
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
