import { ExternalLink } from 'lucide-react';
import GithubMark from '../Components/Icons/GithubMark';
import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchProjects } from '../api/client';
import { useApi } from '../state/useApi';
import { yearRange } from './years';

export default function ProjectDetail({ slug }: { slug: string }) {
  const { data, error, loading, retry } = useApi(fetchProjects);

  if (loading) {
    return <WindowSkeleton lines={3} />;
  }
  if (error) {
    return <WindowError message={error} onRetry={retry} />;
  }

  const project = data?.find((p) => p.slug === slug);
  if (!project) {
    return <p className="text-sm text-stroke/70">That project is not here.</p>;
  }

  const years = yearRange(project.startYear, project.endYear);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <h2 className="font-sans text-xl">{project.title}</h2>
        {years && <span className="font-mono text-xs text-stroke/70">{years}</span>}
      </div>
      <p className="max-w-prose text-sm leading-relaxed text-stroke/80">
        {project.longDescription || project.shortDescription}
      </p>
      {project.skills.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {project.skills.map((skill) => (
            <li
              key={skill.slug}
              className="border border-stroke/30 px-2 py-1 font-mono text-xs"
            >
              {skill.name}
            </li>
          ))}
        </ul>
      )}
      {project.links.length > 0 && (
        <ul className="flex flex-wrap gap-3">
          {project.links.map((link) => (
            <li key={`${link.type}-${link.url}`}>
              <a
                href={link.url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 font-mono text-xs text-stroke/80 underline-offset-4 hover:text-accent hover:underline focus-visible:text-accent"
              >
                {link.type === 'github' ? (
                  <GithubMark />
                ) : (
                  <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
                )}
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
