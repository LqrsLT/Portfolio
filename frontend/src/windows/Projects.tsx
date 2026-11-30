import { ChevronRight, X } from 'lucide-react';
import { ListSkeleton, WindowError } from '../Components/Window/WindowState';
import { fetchProjects } from '../api/client';
import { useApi } from '../state/useApi';
import { filterProjects } from './filterProjects';
import { yearRange } from './years';

interface ProjectsProps {
  onOpen: (slug: string) => void;
  picked: readonly string[];
  onClear: () => void;
}

// as many rows as the list usually has, so the loaded list lands in the same room
const EXPECTED_ROWS = 6;

export default function Projects({ onOpen, picked, onClear }: ProjectsProps) {
  const { data, error, loading, retry } = useApi(fetchProjects);
  // a job is a project row so the cv can share it, but this list is projects
  const projects = filterProjects(
    data?.filter((project) => project.kind !== 'work') ?? [],
    picked,
  );

  if (loading) {
    return <ListSkeleton rows={EXPECTED_ROWS} />;
  }
  if (error) {
    return <WindowError message={error} onRetry={retry} />;
  }

  const nameOf = (slug: string) =>
    data
      ?.flatMap((project) => project.skills)
      .find((skill) => skill.slug === slug)?.name ?? slug;

  return (
    <div className="flex flex-col gap-3">
      {picked.length > 0 && (
        <div className="flex items-center gap-2 font-mono text-xs text-stroke/70">
          <span className="min-w-0 flex-1">
            using {picked.map(nameOf).join(' + ')}
          </span>
          <button
            type="button"
            onClick={onClear}
            className="flex items-center gap-1 border border-stroke/30 px-2 py-1 transition-colors hover:border-accent hover:text-accent focus-visible:border-accent focus-visible:text-accent focus-visible:outline-none motion-reduce:transition-none"
          >
            <X size={12} strokeWidth={1.5} aria-hidden="true" />
            clear
          </button>
        </div>
      )}
      {projects.length === 0 && picked.length > 0 && (
        <p className="font-mono text-sm text-stroke/70">
          no project uses all of these
        </p>
      )}
      <p className="sr-only" aria-live="polite">
        {picked.length > 0 ? `${projects.length} projects shown` : ''}
      </p>
      <ul className="flex flex-col gap-2">
        {projects.map((project) => (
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
                <span className="ml-auto text-xs text-stroke/70">
                  {yearRange(project.startYear, project.endYear)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
