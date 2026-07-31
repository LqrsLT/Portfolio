import { ChevronRight } from 'lucide-react';
import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchProjects } from '../api/client';
import { useApi } from '../state/useApi';
import { yearRange } from './years';

export default function Projects({ onOpen }: { onOpen: (slug: string) => void }) {
  const { data, error, loading, retry } = useApi(fetchProjects);

  if (loading) {
    return <WindowSkeleton lines={4} />;
  }
  if (error) {
    return <WindowError message={error} onRetry={retry} />;
  }

  return (
    <ul className="flex flex-col gap-2">
      {data?.map((project) => (
        <li key={project.slug}>
          <button
            type="button"
            onClick={() => onOpen(project.slug)}
            className="w-full border border-stroke/30 px-3 py-2 text-left transition-colors hover:border-accent focus-visible:border-accent motion-reduce:transition-none"
          >
            <span className="flex items-center gap-2 font-mono text-sm">
              <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              {project.title}
              <span className="ml-auto text-xs text-stroke/50">
                {yearRange(project.startYear, project.endYear)}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
