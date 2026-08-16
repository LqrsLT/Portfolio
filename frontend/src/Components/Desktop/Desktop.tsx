import { SquareArrowOutUpRight } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useChat } from '../../chat/context';
import Bar from '../Bar/Bar';
import Seams from '../Seams/Seams';
import SpatialLines from './SpatialLines';
import Terminal from '../Terminal/Terminal';
import Window from '../Window/Window';
import About from '../../windows/About';
import Admin from '../../windows/Admin';
import Cv from '../../windows/Cv';
import MapWindow from '../../windows/Map';
import ProjectDetail from '../../windows/ProjectDetail';
import Projects from '../../windows/Projects';
import Skills from '../../windows/Skills';
import { useContainerSize } from '../../state/useContainerSize';
import { useIsDesktop } from '../../state/useIsDesktop';
import { usePrefersReducedMotion } from '../../state/usePrefersReducedMotion';
import { useWorld, type World } from '../../state/useWorld';
import {
  useThrowGesture,
  type ThrowRequest,
} from '../../state/useThrowGesture';
import FlyingCard from '../Window/FlyingCard';
import CaughtCard from '../Window/CaughtCard';
import DropTargets from './DropTargets';
import Hint from '../Hint/Hint';
import { markHintSeen } from '../../state/hints';
import { WmProvider } from '../../state/WmProvider';
import { useWm } from '../../state/wmContext';
import {
  tiledColumns,
  currentDetail,
  visibleWindows,
} from '../../state/wmReducer';
import type { WmAction } from '../../state/wmReducer';
import type { CommandActions } from '../../terminal/types';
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
import { dropAt, MAX_PROJECTS, seams as seamsOf } from '../../wm/grid';
import { readHashSlug, writeHashSlug } from '../../wm/hash';
import { popOut, readPopMode } from '../../wm/world/popout';
import { heldElsewhere } from '../../wm/world/presence';
import { spatialLinesAllowed } from '../../wm/world/tiers';
import { centreFraction, tileLayout } from '../../wm/layout';
import type { DragHandle } from '../Window/Window';
import {
  detailId,
  detailSlugOf,
  windowMeta,
  type Rect,
  type WindowId,
} from '../../wm/types';

type ProjectsDragHandlers = ReturnType<typeof useThrowGesture>['handlersFor'];

// a popped out window lands this far off its old tile, so it reads as loose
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

function windowContent(
  id: WindowId,
  actions: CommandActions,
  focusInput: boolean,
  onOpen: (slug: string) => void,
  onPopOutProject?: (slug: string) => void,
  dragHandlers?: ProjectsDragHandlers,
  poppedProjects?: ReadonlySet<string>,
) {
  const slug = detailSlugOf(id);
  if (slug) {
    return <ProjectDetail slug={slug} />;
  }

  switch (id) {
    case 'about':
      return <About />;
    case 'projects':
      return (
        <Projects
          onOpen={onOpen}
          onPopOut={onPopOutProject}
          dragHandlers={dragHandlers}
          hint={<Hint id="throw" when={!!dragHandlers} />}
          popped={poppedProjects}
        />
      );
    case 'admin':
      return <Admin />;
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

function Workspace1({ world }: { world: World }) {
  const { state, dispatch } = useWm();
  const reducedMotion = usePrefersReducedMotion();
  const { ref, element, size } = useContainerSize<HTMLDivElement>();
  const windows = visibleWindows(state);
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

  const chat = useChat();
  const actions: CommandActions = useMemo(
    () => ({
      openProject: (slug: string) => dispatch({ type: 'OPEN_DETAIL', slug }),
      setWorkspace: (ws) => dispatch({ type: 'SET_WORKSPACE', ws }),
      sendMessage: chat.send,
      presence: () => chat.present,
      openAdmin: () => dispatch({ type: 'OPEN_ADMIN' }),
    }),
    [dispatch, chat],
  );

  const [popBlocked, setPopBlocked] = useState(false);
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

  // matched per window, so a project in its own window never hides the map's offer
  const alreadyOpen = heldElsewhere(world.peers);
  const poppedProjects = new Set(
    [...alreadyOpen].flatMap((id) => detailSlugOf(id) ?? []),
  );

  const sendThrow = useCallback(
    (request: ThrowRequest) => {
      const thrown = world.throwProject({ ...request, instant: reducedMotion });
      if (thrown) {
        markHintSeen('throw');
      }
      return thrown;
    },
    [world, reducedMotion],
  );
  const gesture = useThrowGesture(
    sendThrow,
    isDesktop && world.peers.length > 0,
  );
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

  // a popped out window starts exactly where its tile was, so nothing jumps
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
        block: 'nearest',
      });
    }
  }, [openDetail]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && openDetail) {
      closeWindow(detailId(openDetail), openDetail);
    }
  };

  const contentFor = (id: WindowId) =>
    windowContent(
      id,
      actions,
      state.focused === id,
      (slug) => {
        if (!gesture.justDragged()) {
          onOpen(slug);
        }
      },
      isDesktop ? (slug) => onPopOutWindow(detailId(slug)) : undefined,
      isDesktop && world.peers.length > 0 ? gesture.handlersFor : undefined,
      poppedProjects,
    );

  // A project in its own browser window is not in the grid, so it gives its slot
  // back. Only once the window really opened, or a blocked popup would lose it.
  const onPopOutWindow = (id: WindowId) => {
    const opened = popOut(id).ok;
    setPopBlocked(!opened);
    const slug = detailSlugOf(id);
    if (opened && slug) {
      dispatch({ type: 'CLOSE_DETAIL', slug });
    }
  };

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
      onPopOut:
        meta?.poppable && isDesktop && !alreadyOpen.has(id)
          ? () => onPopOutWindow(id)
          : undefined,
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
              className={`${id === 'terminal' ? 'h-72' : ''} ${closingClass(id)}`}
              style={
                {
                  '--wm-stagger': staggerFor(id),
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
          {gesture.dragging && <DropTargets peers={world.peers} />}
          {gesture.flying && (
            <FlyingCard
              title={gesture.flying.title}
              at={gesture.flying.at}
              durationMs={gesture.flying.durationMs}
              leaving={gesture.flying.leaving}
            />
          )}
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
// What to call another window in the ui: the project it shows, or its own name.
function heldName(id: WindowId): string {
  return detailSlugOf(id) ?? windowMeta(id)?.title ?? id;
}

function Workspace2({ world }: { world: World }) {
  const { dispatch } = useWm();
  const isDesktop = useIsDesktop();
  const [popBlocked, setPopBlocked] = useState(false);

  const onPopOutMap = () => setPopBlocked(!popOut('map').ok);
  const mapIsOut = heldElsewhere(world.peers).has('map');

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:flex-row">
      <section aria-label="map" className="min-h-0 flex-1">
        <Window
          id="map"
          title="map"
          focused
          onFocus={(id) => dispatch({ type: 'FOCUS', id })}
          onPopOut={
            isDesktop && world.supported && !mapIsOut ? onPopOutMap : undefined
          }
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
            <div className="mb-3">
              <Hint id="map-across" when={world.peers.length > 0} />
            </div>
            {mapIsOut ? (
              <p className="border border-stroke/30 px-3 py-2 text-stroke/70">
                the map is open in its own window already.
              </p>
            ) : (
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
            )}
            {popBlocked && (
              <p role="status" className="mt-2 text-stroke/70">
                the browser blocked it. allow popups for this site, then try
                again.
              </p>
            )}
            {world.peers.length === 0 ? (
              <p className="mt-3 text-stroke/70">no second window yet</p>
            ) : (
              <div className="mt-3 text-stroke/70">
                <p>
                  {world.peers.length + 1} windows, {world.tier}
                </p>
                <ul className="mt-1">
                  {world.peers.map((peer) => (
                    <li key={peer.id}>
                      &gt;{' '}
                      {peer.held.length
                        ? peer.held.map(heldName).join(', ')
                        : 'the desktop'}
                    </li>
                  ))}
                </ul>
              </div>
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
  const chat = useChat();

  // picking a project anywhere, including in the popped-out map, opens its tile
  useEffect(() => {
    if (world.selection?.kind !== 'project') {
      return;
    }
    dispatch({ type: 'OPEN_DETAIL', slug: world.selection.id });
    markHintSeen('map-across');
  }, [world.selection, dispatch]);

  // a project thrown at this window lands as a tile in the grid
  useEffect(() => {
    if (!world.caught) {
      return;
    }
    const slug = world.caught.slug;
    const land = setTimeout(() => {
      dispatch({ type: 'OPEN_DETAIL', slug });
      world.clearCaught();
    }, world.caught.flightMs);
    return () => clearTimeout(land);
  }, [world, dispatch]);

  // The hash opens a project and is then spent. One slug cannot mirror a grid that
  // holds several, remembers itself, and has windows of its own carrying projects.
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
    <main className="flex h-dvh flex-col">
      <Bar
        workspace={state.workspace}
        onWorkspace={(ws) => dispatch({ type: 'SET_WORKSPACE', ws })}
        terminalOpen={state.terminalOpen}
        onTerminal={() =>
          dispatch({ type: state.terminalOpen ? 'CLOSE_TERMINAL' : 'OPEN_TERMINAL' })
        }
        unread={chat.unread}
      />
      {state.workspace === 1 ? (
        <Workspace1 world={world} />
      ) : (
        <Workspace2 world={world} />
      )}
      {world.caught && <CaughtCard toss={world.caught} />}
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
  // A project window is a shelf, not a slot: every project thrown at it stays,
  // so two windows side by side can build up different piles of work.
  const opened = detailSlugOf(id);
  const [held, setHeld] = useState<string[]>(opened ? [opened] : []);
  const [focused, setFocused] = useState<string | null>(opened);
  const advertised = useMemo(
    () => (opened ? held.map(detailId) : [id]),
    [held, id, opened],
  );
  const world = useWorld('pop', advertised);
  const reducedMotion = usePrefersReducedMotion();

  const catchable = opened !== null;
  useEffect(() => {
    const toss = world.caught;
    if (!toss || !catchable) {
      return;
    }
    const land = setTimeout(() => {
      // Shelf order never changes for a project already on it: moving its dom node
      // would start the border animation over. A full shelf drops its oldest.
      setHeld((previous) =>
        previous.includes(toss.slug)
          ? previous
          : [...previous, toss.slug].slice(-MAX_PROJECTS),
      );
      setFocused(toss.slug);
      world.clearCaught();
    }, toss.flightMs);
    return () => clearTimeout(land);
  }, [world, catchable]);

  const chat = useChat();
  const actions: CommandActions = useMemo(
    () => ({
      openProject: () => {},
      setWorkspace: () => {},
      sendMessage: chat.send,
      presence: () => chat.present,
      openAdmin: () => {},
    }),
    [chat],
  );

  const drop = (slug: string) => {
    setHeld((previous) => previous.filter((s) => s !== slug));
    setFocused((current) => (current === slug ? null : current));
  };

  // Throwing out of a shelf moves the project rather than copying it: a shelf is
  // somewhere a project was put. The projects list stays a list, and copies.
  const sendThrow = useCallback(
    (request: ThrowRequest) => {
      const thrown = world.throwProject({ ...request, instant: reducedMotion });
      if (thrown) {
        markHintSeen('throw');
        drop(request.slug);
      }
      return thrown;
    },
    [world, reducedMotion],
  );
  const gesture = useThrowGesture(sendThrow, world.peers.length > 0);

  return (
    <main className="flex h-dvh flex-col gap-4 p-4">
      {catchable ? (
        <>
          <Hint id="shelf" when={world.supported} />
          {/* the shelf shares the height of the screen, it never scrolls */}
          {held.map((slug) => (
            <div key={slug} className="min-h-0 flex-1">
              <Window
                id={detailId(slug)}
                title={slug}
                focused={slug === focused}
                onFocus={() => setFocused(slug)}
                onClose={() => drop(slug)}
                dragHandle={gesture.handlersFor(slug, slug)}
              >
                <ProjectDetail slug={slug} />
              </Window>
            </div>
          ))}
          {held.length === 0 && (
            <p className="m-auto font-mono text-sm text-stroke/70">
              empty. drag a project onto this window to put it here.
            </p>
          )}
        </>
      ) : (
        <Window
          id={id}
          title={windowMeta(id)?.title ?? id}
          focused
          onFocus={() => {}}
        >
          {id === 'map' ? (
            <div className="flex h-full min-h-0 flex-col gap-3">
              <Hint id="map-across" when={world.peers.length > 0} />
              <div className="min-h-0 flex-1">
                <MapWindow
                  selection={world.selection}
                  onSelect={world.select}
                />
              </div>
            </div>
          ) : (
            <Terminal actions={actions} focusInput />
          )}
        </Window>
      )}
      {gesture.dragging && <DropTargets peers={world.peers} />}
      {gesture.flying && (
        <FlyingCard
          title={gesture.flying.title}
          at={gesture.flying.at}
          durationMs={gesture.flying.durationMs}
          leaving={gesture.flying.leaving}
        />
      )}
      {world.caught && <CaughtCard toss={world.caught} />}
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
