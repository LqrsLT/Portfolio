import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Bar from '../Bar/Bar';
import Seams from '../Seams/Seams';
import Terminal from '../Terminal/Terminal';
import Window from '../Window/Window';
import About from '../../windows/About';
import Admin from '../../windows/Admin';
import Cv from '../../windows/Cv';
import ProjectDetail from '../../windows/ProjectDetail';
import Projects from '../../windows/Projects';
import Skills from '../../windows/Skills';
import { useContainerSize } from '../../state/useContainerSize';
import { useIsDesktop } from '../../state/useIsDesktop';
import { useKonami } from '../../state/useKonami';
import { usePrefersReducedMotion } from '../../state/usePrefersReducedMotion';
import { WmProvider } from '../../state/WmProvider';
import { useWm } from '../../state/wmContext';
import {
  tiledColumns,
  currentDetail,
  stackedWindows,
  visibleWindows,
} from '../../state/wmReducer';
import type { WmAction } from '../../state/wmReducer';
import type { CommandActions, Stunt } from '../../terminal/types';
import {
  clampSize,
  clampToContainer,
  dragTo,
  minWindow,
  resizeTo,
  startsDrag,
  type DragOrigin,
  type ResizeOrigin,
} from '../../wm/drag';
import { dropAt, seams as seamsOf } from '../../wm/grid';
import { readHashSlug, writeHashSlug } from '../../wm/hash';
import { centreFraction, tileLayout } from '../../wm/layout';
import type { DragHandle } from '../Window/Window';
import {
  detailId,
  detailSlugOf,
  windowMeta,
  type Rect,
  type WindowId,
} from '../../wm/types';

// a floated window lands this far off its old tile, so it reads as loose
const FLOAT_OFFSET = 12;

// ctrl and an arrow nudge a floating window by this many pixels
const KEY_RESIZE_STEP = 24;

// how long a closing window is left up to be un-drawn, matching Window.css
const WINDOW_EXIT_MS = 180;

const RESIZE_KEYS: Record<string, { w: number; h: number } | undefined> = {
  ArrowRight: { w: KEY_RESIZE_STEP, h: 0 },
  ArrowLeft: { w: -KEY_RESIZE_STEP, h: 0 },
  ArrowDown: { w: 0, h: KEY_RESIZE_STEP },
  ArrowUp: { w: 0, h: -KEY_RESIZE_STEP },
};

interface SkillFilter {
  picked: readonly string[];
  onToggle: (slug: string) => void;
  onClear: () => void;
}

function windowContent(
  id: WindowId,
  actions: CommandActions,
  focusInput: boolean,
  onOpen: (slug: string) => void,
  filter: SkillFilter,
) {
  const slug = detailSlugOf(id);
  if (slug) {
    return (
      <ProjectDetail
        slug={slug}
        picked={filter.picked}
        onToggle={filter.onToggle}
      />
    );
  }

  switch (id) {
    case 'about':
      return <About />;
    case 'projects':
      return (
        <Projects
          onOpen={onOpen}
          picked={filter.picked}
          onClear={filter.onClear}
        />
      );
    case 'admin':
      return <Admin />;
    case 'skills':
      return <Skills picked={filter.picked} onToggle={filter.onToggle} />;
    case 'cv':
      return <Cv />;
    case 'terminal':
      // the wm focusing the terminal means the caret belongs there
      return <Terminal actions={actions} focusInput={focusInput} />;
    default:
      return null;
  }
}

// spelled out whole, so tailwind finds the class names
const STUNT_CLASS: Record<Stunt, string> = {
  'barrel-roll': 'animate-barrel-roll',
  flip: 'animate-flip',
};

function Desk({ onStunt }: { onStunt: (move: Stunt) => void }) {
  const { state, dispatch } = useWm();
  const reducedMotion = usePrefersReducedMotion();
  const { ref, element, size } = useContainerSize<HTMLDivElement>();
  const windows = visibleWindows(state);
  const stacked = stackedWindows(state);
  const columns = tiledColumns(state);
  const rects = size
    ? tileLayout(columns, size, state.columnWeights, state.rowWeights)
    : null;
  const seams = seamsOf(
    columns,
    state.columnWeights,
    state.rowWeights,
    size ?? undefined,
  );
  const openDetail = currentDetail(state);
  const onOpen = (slug: string) => dispatch({ type: 'OPEN_DETAIL', slug });
  const onFocus = (id: WindowId) => dispatch({ type: 'FOCUS', id });
  const detailCardRef = useRef<HTMLDivElement | null>(null);
  const detailSectionRef = useRef<HTMLElement | null>(null);
  const projectsSectionRef = useRef<HTMLElement | null>(null);
  const isFirstRender = useRef(true);
  // the cascade belongs to the desktop coming up, so a window opened later has
  // nothing to wait behind. captured once per mount, never set again.
  const [cascadeIds] = useState(windows);
  const staggerFor = (id: WindowId) => {
    const index = cascadeIds.indexOf(id);
    return `${index < 0 ? 0 : index * 120}ms`;
  };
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
      openAdmin: () => dispatch({ type: 'OPEN_ADMIN' }),
      stunt: onStunt,
    }),
    [dispatch, onStunt],
  );

  // a view of the content, not layout, so it is not persisted
  const [picked, setPicked] = useState<readonly string[]>([]);
  const filter: SkillFilter = {
    picked,
    onToggle: (slug) =>
      setPicked((current) =>
        current.includes(slug)
          ? current.filter((kept) => kept !== slug)
          : [...current, slug],
      ),
    onClear: () => setPicked([]),
  };

  const [seamDragging, setSeamDragging] = useState(false);
  // A closed window is un-drawn before the grid takes its space back, so it does
  // not pop out of existence. The reducer only hears about it once that is done.
  const [closing, setClosing] = useState<readonly WindowId[]>([]);
  const closeTimers = useRef<number[]>([]);

  useEffect(
    () => () => closeTimers.current.forEach((pending) => clearTimeout(pending)),
    [],
  );

  const closeWindow = (id: WindowId, slug?: string) => {
    const closed: WmAction =
      id === 'terminal'
        ? { type: 'CLOSE_TERMINAL' }
        : id === 'admin'
          ? { type: 'CLOSE_ADMIN' }
          : { type: 'CLOSE_DETAIL', slug };
    if (reducedMotion) {
      dispatch(closed);
      return;
    }
    if (closing.includes(id)) {
      return;
    }
    setClosing((ids) => [...ids, id]);
    const timer = window.setTimeout(() => {
      closeTimers.current = closeTimers.current.filter(
        (pending) => pending !== timer,
      );
      setClosing((ids) => ids.filter((closingId) => closingId !== id));
      dispatch(closed);
    }, WINDOW_EXIT_MS);
    closeTimers.current.push(timer);
  };

  const closingClass = (id: WindowId) =>
    closing.includes(id) ? 'wm-window-closing pointer-events-none' : '';

  const dragOrigin = useRef<DragOrigin | null>(null);
  const resizeOrigin = useRef<ResizeOrigin | null>(null);

  const floatingRect = (id: WindowId): Rect | null => {
    const window = state.floating[id];
    if (!window || !size) {
      return null;
    }
    const windowSize = clampSize(window.size, size, minWindow(id));
    const pos = clampToContainer(window.pos, windowSize, size);
    return { ...pos, ...windowSize };
  };

  // a floated window starts exactly where its tile was, so nothing jumps
  const onFloatWindow = (id: WindowId) => {
    const from = rects?.get(id);
    if (!from || !size) {
      return;
    }
    dispatch({
      type: 'FLOAT_WINDOW',
      id,
      pos: { x: from.x + FLOAT_OFFSET, y: from.y + FLOAT_OFFSET },
      size: clampSize({ w: from.w, h: from.h }, size, minWindow(id)),
    });
  };

  // back into the column its middle is nearest to, above whatever it landed on
  const onTileWindow = (id: WindowId) => {
    const rect = floatingRect(id);
    if (!rect || !size) {
      return;
    }
    const spot = dropAt(
      columns,
      id,
      centreFraction(rect, size),
      state.columnWeights,
    );
    dispatch({
      type: 'TILE_WINDOW',
      id,
      column: spot.column,
      neighbour: columns[spot.column][spot.index] ?? null,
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
        dispatch({ type: 'FOCUS', id });
        if (!startsDrag(e.target)) {
          return;
        }
        dragOrigin.current = {
          pointer: { x: e.clientX, y: e.clientY },
          window: { x: rect.x, y: rect.y },
        };
        e.currentTarget.setPointerCapture(e.pointerId);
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
            minWindow(id),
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
      size: clampSize(
        { w: rect.w + step.w, h: rect.h + step.h },
        size,
        minWindow(id),
      ),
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
        block: 'start',
      });
    }
  }, [openDetail]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && openDetail) {
      closeWindow(detailId(openDetail), openDetail);
    }
  };

  const contentFor = (id: WindowId) =>
    windowContent(id, actions, state.focused === id, onOpen, filter);

  const chromeFor = (id: WindowId) => {
    const meta = windowMeta(id);
    const slug = detailSlugOf(id);
    return {
      id,
      title: meta?.title ?? id,
      focused: state.focused === id,
      onFocus,
      onClose: meta?.closable
        ? () => closeWindow(id, slug ?? undefined)
        : undefined,
    };
  };

  return (
    <div ref={ref} className="relative min-h-0 flex-1" onKeyDown={onKeyDown}>
      {/* mobile: one stack, nothing floats and nothing resizes */}
      {!isDesktop && (
        <div className="flex flex-col gap-4 p-4">
          {stacked.map((id) => (
            <div
              key={id}
              ref={
                openDetail && detailSlugOf(id) === openDetail
                  ? detailCardRef
                  : undefined
              }
              className={`scroll-mt-4 ${id === 'terminal' ? 'h-72' : ''} ${closingClass(id)}`}
              style={
                {
                  '--wm-stagger': staggerFor(id),
                } as React.CSSProperties
              }
            >
              <Window ref={sectionRef(id)} {...chromeFor(id)}>
                {contentFor(id)}
              </Window>
            </div>
          ))}
        </div>
      )}
      {isDesktop && (
        <div>
          {/* one list for both states: popping a window out has to keep the same
              dom node, or it replays its opening animation and loses what is in it */}
          {windows.map((id) => {
            const floating = floatingRect(id);
            const rect = floating ?? rects?.get(id);
            if (!rect) {
              return null;
            }
            return (
              <div
                key={id}
                onKeyDown={floating ? onFloatingKeyDown(id) : undefined}
                className={`absolute ${closingClass(id)} ${
                  // a dragged window tracks the pointer, so no transition there
                  floating
                    ? 'z-20'
                    : seamDragging
                      ? ''
                      : 'transition-all duration-300 ease-out motion-reduce:transition-none'
                }`}
                style={
                  {
                    transform: `translate(${rect.x}px, ${rect.y}px)`,
                    width: rect.w,
                    height: rect.h,
                    '--wm-stagger': staggerFor(id),
                  } as React.CSSProperties
                }
              >
                <Window
                  ref={sectionRef(id)}
                  {...chromeFor(id)}
                  dragHandle={floating ? dragHandleFor(id) : undefined}
                  resizeGrip={floating ? resizeGripFor(id) : undefined}
                  onFloat={floating ? undefined : () => onFloatWindow(id)}
                  onTile={floating ? () => onTileWindow(id) : undefined}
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
              containerRef={element}
              onResize={(id, at) =>
                dispatch({ type: 'RESIZE_SEAM', id, at, container: size })
              }
              onDragging={setSeamDragging}
            />
          )}
        </div>
      )}
    </div>
  );
}
function DesktopInner() {
  const { state, dispatch } = useWm();
  const reducedMotion = usePrefersReducedMotion();
  const [stunt, setStunt] = useState<Stunt | null>(null);
  // with motion turned down there is nothing to show, so it does not start
  const startStunt = useCallback(
    (move: Stunt) => {
      if (!reducedMotion) {
        setStunt(move);
      }
    },
    [reducedMotion],
  );
  useKonami(() => startStunt('barrel-roll'));

  // The hash opens a project and is then spent. One slug cannot mirror a grid that
  // holds several and remembers itself.
  useEffect(() => {
    const consume = () => {
      const slug = readHashSlug();
      if (slug) {
        dispatch({ type: 'OPEN_DETAIL', slug });
      }
      if (window.location.hash) {
        writeHashSlug(null);
      }
    };
    consume();
    window.addEventListener('hashchange', consume);
    return () => window.removeEventListener('hashchange', consume);
  }, [dispatch]);

  return (
    <main
      className={`flex h-dvh flex-col ${stunt ? STUNT_CLASS[stunt] : ''}`}
      // the windows run animations of their own, and those bubble up here too
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) {
          setStunt(null);
        }
      }}
    >
      <Bar
        terminalOpen={state.terminalOpen}
        onTerminal={() =>
          dispatch({
            type: state.terminalOpen ? 'CLOSE_TERMINAL' : 'OPEN_TERMINAL',
          })
        }
      />
      <Desk onStunt={startStunt} />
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
