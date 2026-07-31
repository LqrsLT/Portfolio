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
      className={`wm-window flex h-full w-full flex-col border bg-transparent outline-none transition duration-300 motion-reduce:transition-none ${
        focused ? 'border-accent shadow-focus' : 'border-stroke/30'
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
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
    </section>
  );
}
