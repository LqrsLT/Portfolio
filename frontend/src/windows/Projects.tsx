import { ChevronRight, SquareArrowOutUpRight } from 'lucide-react';
import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchProjects } from '../api/client';
import { useApi } from '../state/useApi';
import { yearRange } from './years';

interface ProjectsProps {
  onOpen: (slug: string) => void;
  // left out where a second window makes no sense, which hides the button
  onPopOut?: (slug: string) => void;
}

export default function Projects({ onOpen, onPopOut }: ProjectsProps) {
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
        <li
          key={project.slug}
          className="flex items-stretch border border-stroke/30 transition-colors focus-within:border-accent hover:border-accent motion-reduce:transition-none"
        >
          <button
            type="button"
            onClick={() => onOpen(project.slug)}
            className="min-w-0 flex-1 px-3 py-2 text-left"
          >
            <span className="flex items-center gap-2 font-mono text-sm">
              <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              {project.title}
              <span className="ml-auto text-xs text-stroke/50">
                {yearRange(project.startYear, project.endYear)}
              </span>
            </span>
          </button>
          {onPopOut && (
            <button
              type="button"
              aria-label={`open ${project.title} in its own window`}
              onClick={() => onPopOut(project.slug)}
              className="border-l border-stroke/20 px-3 text-stroke/50 transition-colors hover:text-accent focus-visible:text-accent motion-reduce:transition-none"
            >
              <SquareArrowOutUpRight
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
              />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
