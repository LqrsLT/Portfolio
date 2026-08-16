import {
  LayoutGrid,
  PictureInPicture2,
  SquareArrowOutUpRight,
  X,
} from 'lucide-react';
import { forwardRef, type ReactNode } from 'react';
import type { WindowId } from '../../wm/types';
import './Window.css';

// A floating window hands its header over as the drag handle, and its corner as the
// resize grip. Tiled ones do neither, they move by their seams.
export interface DragHandle {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
  onPointerUp: (e: React.PointerEvent<HTMLElement>) => void;
}

interface WindowProps {
  id: WindowId;
  title: string;
  focused: boolean;
  onFocus: (id: WindowId) => void;
  onClose?: () => void;
  dragHandle?: DragHandle;
  // out of the grid, into a window that drags and resizes on its own
  onFloat?: () => void;
  // back into the grid, at the slot it was dropped nearest to
  onTile?: () => void;
  // out of the browser tab entirely, into a second real window
  onPopOut?: () => void;
  resizeGrip?: DragHandle;
  children: ReactNode;
}

// The ref reaches the section so the desktop can move real focus when it opens or
// closes a window itself.
const Window = forwardRef<HTMLElement, WindowProps>(function Window(
  {
    id,
    title,
    focused,
    onFocus,
    onClose,
    dragHandle,
    onFloat,
    onTile,
    onPopOut,
    resizeGrip,
    children,
  },
  ref,
) {
  // the background is solid, not transparent, so a floating window hides what it
  // covers instead of letting the tile underneath bleed through
  return (
    <section
      ref={ref}
      aria-label={title}
      tabIndex={0}
      onFocus={() => onFocus(id)}
      onMouseDown={() => onFocus(id)}
      className={`wm-window relative flex h-full w-full flex-col border bg-bg outline-none transition duration-300 motion-reduce:transition-none ${
        focused ? 'border-accent shadow-focus' : 'border-stroke/30'
      }`}
    >
      <header
        {...dragHandle}
        className={`flex items-center justify-between border-b border-inherit px-3 py-1 font-mono text-xs lowercase tracking-wide ${
          dragHandle
            ? 'cursor-grab touch-none select-none active:cursor-grabbing'
            : ''
        }`}
      >
        <span>{title}</span>
        <span className="flex items-center">
          {onFloat && (
            <button
              type="button"
              aria-label={`pop ${title} out of the grid`}
              onClick={onFloat}
              className="px-1 hover:text-accent focus-visible:text-accent"
            >
              <PictureInPicture2
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>
          )}
          {onTile && (
            <button
              type="button"
              aria-label={`put ${title} back in the grid`}
              onClick={onTile}
              className="px-1 hover:text-accent focus-visible:text-accent"
            >
              <LayoutGrid size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
          {onPopOut && (
            <button
              type="button"
              aria-label={`open ${title} in a second window`}
              onClick={onPopOut}
              className="px-1 hover:text-accent focus-visible:text-accent"
            >
              <SquareArrowOutUpRight
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              aria-label={`close ${title}`}
              onClick={onClose}
              className="px-1 hover:text-accent focus-visible:text-accent"
            >
              <X size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          )}
        </span>
      </header>
      <div className="wm-scrollbar min-h-0 flex-1 overflow-auto p-4">
        {children}
      </div>
      {/* two nested corner brackets, which reads as a grip from across the page */}
      {resizeGrip && (
        <div
          {...resizeGrip}
          aria-hidden="true"
          title="drag to resize"
          className="absolute bottom-0 right-0 h-5 w-5 cursor-nwse-resize touch-none border-b-2 border-r-2 border-current text-stroke/60 transition-colors after:absolute after:bottom-1 after:right-1 after:h-2 after:w-2 after:border-b-2 after:border-r-2 after:border-current after:content-[''] hover:text-accent motion-reduce:transition-none"
        />
      )}
    </section>
  );
});

export default Window;
