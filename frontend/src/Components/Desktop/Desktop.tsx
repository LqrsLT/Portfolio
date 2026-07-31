import { useEffect, useMemo, useRef, useState } from 'react';
import Bar from '../Bar/Bar';
import Terminal from '../Terminal/Terminal';
import Window from '../Window/Window';
import About from '../../windows/About';
import Cv from '../../windows/Cv';
import ProjectDetail from '../../windows/ProjectDetail';
import Projects from '../../windows/Projects';
import Skills from '../../windows/Skills';
import { useContainerSize } from '../../state/useContainerSize';
import { WmProvider } from '../../state/WmProvider';
import { useWm } from '../../state/wmContext';
import { visibleTiles } from '../../state/wmReducer';
import type { CommandActions } from '../../terminal/types';
import { clampToContainer, dragTo, type DragOrigin } from '../../wm/drag';
import { readHashSlug, writeHashSlug } from '../../wm/hash';
import { popOut, readPopMode } from '../../wm/world/popout';
import {
  computeLayout,
  terminalDefaultPos,
  terminalSize,
} from '../../wm/layout';
import { WINDOWS, type WindowId } from '../../wm/types';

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
  const rects = size ? computeLayout(tiles, size) : null;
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
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia('(min-width: 768px)').matches,
  );

  const actions: CommandActions = useMemo(
    () => ({
      openProject: (slug: string) => dispatch({ type: 'OPEN_DETAIL', slug }),
      setWorkspace: (ws) => dispatch({ type: 'SET_WORKSPACE', ws }),
    }),
    [dispatch],
  );

  const closeTerminal = () => dispatch({ type: 'CLOSE_TERMINAL' });
  const [popBlocked, setPopBlocked] = useState(false);
  const onPopOutTerminal = () => setPopBlocked(!popOut('terminal').ok);
  const termSize = size ? terminalSize(size) : null;
  // a window dragged to the far edge has to come back when the desktop shrinks
  const termPos =
    size && termSize
      ? state.terminalPos
        ? clampToContainer(state.terminalPos, termSize, size)
        : terminalDefaultPos(size)
      : null;
  const dragOrigin = useRef<DragOrigin | null>(null);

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

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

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
          {state.terminalOpen && (
            <details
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
          )}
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
                  className="absolute transition-all duration-300 ease-out motion-reduce:transition-none"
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
          {state.terminalOpen && termPos && termSize && (
            // no transition here: a dragged window has to track the pointer
            <div
              className="absolute"
              style={
                {
                  transform: `translate(${termPos.x}px, ${termPos.y}px)`,
                  width: termSize.w,
                  height: termSize.h,
                  '--wm-stagger': `${tiles.length * 120}ms`,
                } as React.CSSProperties
              }
            >
              <Window
                id="terminal"
                title="terminal"
                focused={state.focused === 'terminal'}
                onFocus={onFocus}
                onClose={closeTerminal}
                dragHandle={dragHandle}
                onPopOut={onPopOutTerminal}
              >
                {/* the wm focusing the terminal means the caret belongs there */}
                <Terminal
                  actions={actions}
                  onClose={closeTerminal}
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

function Workspace2() {
  return (
    <section
      aria-label="map"
      className="flex min-h-0 flex-1 items-center justify-center p-8"
    >
      <p className="max-w-prose border border-stroke/30 p-6 font-mono text-sm text-stroke/70">
        workspace 2 - the map lands in phase 4
      </p>
    </section>
  );
}

function DesktopInner() {
  const { state, dispatch } = useWm();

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
        terminalOpen={state.terminalOpen}
        onTerminal={() =>
          dispatch({
            type: state.terminalOpen ? 'CLOSE_TERMINAL' : 'OPEN_TERMINAL',
          })
        }
      />
      {state.workspace === 1 ? <Workspace1 /> : <Workspace2 />}
    </main>
  );
}

// A popped-out window is a whole page: no bar, no grid, and it fetches its own
// data, so closing the window it came from cannot empty it.
function PopMode({ id }: { id: WindowId }) {
  const actions: CommandActions = useMemo(
    () => ({ openProject: () => {}, setWorkspace: () => {} }),
    [],
  );

  return (
    <main className="h-dvh p-4">
      <Window id={id} title={WINDOWS[id].title} focused onFocus={() => {}}>
        {id === 'terminal' ? <Terminal actions={actions} focusInput /> : null}
      </Window>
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
