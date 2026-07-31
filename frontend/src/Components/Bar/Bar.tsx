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
      className="flex h-10 items-center justify-between border-b border-stroke/30 px-3 font-mono text-xs"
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
                workspace === ws ? 'border-accent text-accent' : 'border-stroke/30'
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
          {/* lucide dropped brand icons, the github mark stays hand drawn, tuned to match lucide's stroke */}
          <svg
            viewBox="0 0 16 16"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M8 1.5a6.5 6.5 0 0 0-2 12.7c.3 0 .4-.1.4-.3v-1.2c-1.8.4-2.2-.8-2.2-.8-.3-.8-.7-1-.7-1-.6-.4 0-.4 0-.4.7 0 1 .7 1 .7.6 1 1.6.7 2 .5 0-.4.2-.7.4-.9-1.4-.2-2.9-.7-2.9-3.2 0-.7.2-1.3.6-1.7 0-.2-.3-.9.1-1.8 0 0 .5-.2 1.8.7a6 6 0 0 1 3.2 0c1.2-.9 1.8-.7 1.8-.7.4.9.1 1.6.1 1.8.4.4.6 1 .6 1.7 0 2.5-1.5 3-2.9 3.2.2.2.4.6.4 1.2v1.9c0 .2.1.3.4.3A6.5 6.5 0 0 0 8 1.5Z" />
          </svg>
        </a>
        <time dateTime={now.toISOString()}>{formatClock(now)}</time>
      </div>
    </nav>
  );
}
