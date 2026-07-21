import { ChevronRight } from 'lucide-react';
import { PLACEHOLDER_PROJECTS } from './placeholder';

export default function Projects({ onOpen }: { onOpen: (slug: string) => void }) {
  return (
    <ul className="flex flex-col gap-2">
      {PLACEHOLDER_PROJECTS.map((p) => (
        <li key={p.slug}>
          <button
            type="button"
            onClick={() => onOpen(p.slug)}
            className="w-full border border-stroke/30 px-3 py-2 text-left transition-colors hover:border-accent focus-visible:border-accent motion-reduce:transition-none"
          >
            <span className="flex items-center gap-2 font-mono text-sm">
              <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              {p.name}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
