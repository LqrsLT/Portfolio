import { ChevronRight, SquareArrowOutUpRight } from 'lucide-react';
import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchProjects } from '../api/client';
import { useApi } from '../state/useApi';
import { yearRange } from './years';

type RowHandlers = {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
  onPointerUp: (e: React.PointerEvent<HTMLElement>) => void;
};

interface ProjectsProps {
  onOpen: (slug: string) => void;
  // left out where a second window makes no sense, which hides the button
  onPopOut?: (slug: string) => void;
  // pointer handlers that turn a row into something throwable
  dragHandlers?: (slug: string, title: string) => RowHandlers;
  // shown above the list, where someone reading the projects will meet it
  hint?: React.ReactNode;
  // projects that already have a window of their own, so it is not offered twice
  popped?: ReadonlySet<string>;
}

export default function Projects({
  onOpen,
  onPopOut,
  dragHandlers,
  hint,
  popped,
}: ProjectsProps) {
  const { data, error, loading, retry } = useApi(fetchProjects);
  // a job is a project row so the cv and the map can share it, but this list is
  // projects
  const projects = data?.filter((project) => project.kind !== 'work');

  if (loading) {
    return <WindowSkeleton lines={4} />;
  }
  if (error) {
    return <WindowError message={error} onRetry={retry} />;
  }

  return (
    <div className="flex flex-col gap-2">
      {hint}
      <ul className="flex flex-col gap-2">
      {projects?.map((project) => (
        <li
          key={project.slug}
          className="flex items-stretch border border-stroke/30 transition-colors focus-within:border-accent hover:border-accent motion-reduce:transition-none"
        >
          <button
            type="button"
            onClick={() => onOpen(project.slug)}
            {...dragHandlers?.(project.slug, project.title)}
            className="min-w-0 flex-1 touch-none px-3 py-2 text-left"
          >
            <span className="flex items-center gap-2 font-mono text-sm">
              <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
              {project.title}
              <span className="ml-auto text-xs text-stroke/70">
                {yearRange(project.startYear, project.endYear)}
              </span>
            </span>
          </button>
          {onPopOut && !popped?.has(project.slug) && (
            <button
              type="button"
              aria-label={`open ${project.title} in its own window`}
              onClick={() => onPopOut(project.slug)}
              className="border-l border-stroke/20 px-3 text-stroke/70 transition-colors hover:text-accent focus-visible:text-accent motion-reduce:transition-none"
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
    </div>
  );
}
