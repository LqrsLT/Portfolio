import { Mail, SquareTerminal } from 'lucide-react';
import GithubMark from '../Icons/GithubMark';
import { useEffect, useState } from 'react';
import { fetchAbout } from '../../api/client';
import { useApi } from '../../state/useApi';
import type { WorkspaceId } from '../../wm/types';
import { formatClock } from './clock';

interface BarProps {
  workspace: WorkspaceId;
  onWorkspace: (ws: WorkspaceId) => void;
  terminalFocused: boolean;
  onTerminal: () => void;
  // something arrived in the room while the terminal was not being looked at
  unread?: boolean;
}

const WORKSPACES: readonly WorkspaceId[] = [1, 2];
const GITHUB_URL = 'https://github.com/LarsLT';

export default function Bar({
  workspace,
  onWorkspace,
  terminalFocused,
  onTerminal,
  unread = false,
}: BarProps) {
  const [now, setNow] = useState(() => new Date());
  // the address lives in the database, the bar just shows what is there
  const { data } = useApi(fetchAbout);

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
              className={`border px-2 py-0.5 transition-colors focus-visible:border-accent motion-reduce:transition-none ${
                workspace === ws
                  ? 'border-accent text-accent'
                  : 'border-stroke/30'
              }`}
            >
              {ws}
            </button>
          ))}
        </div>
        <span className="text-stroke/70">~ lars</span>
      </div>
      <div className="flex items-center gap-4">
        {/* the terminal is always there, so this puts the caret in it */}
        <button
          type="button"
          aria-label={
            unread
              ? 'focus the terminal, unread messages'
              : 'focus the terminal'
          }
          onClick={onTerminal}
          className={`relative transition-colors hover:text-accent focus-visible:text-accent motion-reduce:transition-none ${
            terminalFocused ? 'text-accent' : ''
          }`}
        >
          <SquareTerminal size={16} strokeWidth={1.5} aria-hidden="true" />
          {unread && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-accent"
            />
          )}
        </button>
        {data && (
          <a
            href={`mailto:${data.email}`}
            aria-label="email"
            className="hover:text-accent focus-visible:text-accent"
          >
            <Mail size={16} strokeWidth={1.5} aria-hidden="true" />
          </a>
        )}
        <a
          href={GITHUB_URL}
          aria-label="github"
          className="hover:text-accent focus-visible:text-accent"
        >
          <GithubMark />
        </a>
        <time dateTime={now.toISOString()}>{formatClock(now)}</time>
      </div>
    </nav>
  );
}
