import { Mail, SquareTerminal } from 'lucide-react';
import GithubMark from '../Icons/GithubMark';
import { useEffect, useState } from 'react';
import { fetchAbout } from '../../api/client';
import { useApi } from '../../state/useApi';
import { formatClock } from './clock';

interface BarProps {
  terminalOpen: boolean;
  onTerminal: () => void;
}

const GITHUB_URL = 'https://github.com/LqrsLT';

export default function Bar({ terminalOpen, onTerminal }: BarProps) {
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
      <span className="text-stroke/70">~ lars</span>
      <div className="flex items-center gap-4">
        <button
          type="button"
          aria-label={terminalOpen ? 'close the terminal' : 'open the terminal'}
          aria-pressed={terminalOpen}
          onClick={onTerminal}
          className={`transition-colors hover:text-accent focus-visible:text-accent motion-reduce:transition-none ${
            terminalOpen ? 'text-accent' : ''
          }`}
        >
          <SquareTerminal size={16} strokeWidth={1.5} aria-hidden="true" />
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
