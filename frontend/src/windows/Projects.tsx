import { ChevronRight } from 'lucide-react';
import { ListSkeleton, WindowError } from '../Components/Window/WindowState';
import { fetchProjects } from '../api/client';
import { useApi } from '../state/useApi';
import { yearRange } from './years';

interface ProjectsProps {
  onOpen: (slug: string) => void;
}

// as many rows as the list usually has, so the loaded list lands in the same room
const EXPECTED_ROWS = 6;

export default function Projects({ onOpen }: ProjectsProps) {
  const { data, error, loading, retry } = useApi(fetchProjects);
  // a job is a project row so the cv can share it, but this list is projects
  const projects = data?.filter((project) => project.kind !== 'work');

  if (loading) {
    return <ListSkeleton rows={EXPECTED_ROWS} />;
  }
  if (error) {
    return <WindowError message={error} onRetry={retry} />;
  }

  return (
    <ul className="flex flex-col gap-2">
      {projects?.map((project) => (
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
  );
}
