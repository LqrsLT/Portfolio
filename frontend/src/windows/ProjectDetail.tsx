import { ExternalLink } from 'lucide-react';
import GithubMark from '../Components/Icons/GithubMark';
import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchProjects } from '../api/client';
import { useApi } from '../state/useApi';
import { paragraphs } from './paragraphs';
import { yearRange } from './years';

interface ProjectDetailProps {
  slug: string;
  // the same pick the skills window makes, so a tag here filters the list too
  picked?: readonly string[];
  onToggle?: (slug: string) => void;
}

export default function ProjectDetail({
  slug,
  picked = [],
  onToggle,
}: ProjectDetailProps) {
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
        {(project.company || years) && (
          <span className="font-mono text-xs text-stroke/70">
            {[project.company, years].filter(Boolean).join(', ')}
          </span>
        )}
      </div>
      <div className="flex max-w-prose flex-col gap-3 text-sm leading-relaxed text-stroke/80">
        {paragraphs(project.longDescription || project.shortDescription).map(
          (paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ),
        )}
      </div>
      {project.skills.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {project.skills.map((skill) => {
            const chip = 'border px-2 py-1 font-mono text-xs';
            if (!onToggle) {
              return (
                <li key={skill.slug} className={`${chip} border-stroke/30`}>
                  {skill.name}
                </li>
              );
            }
            const on = picked.includes(skill.slug);
            return (
              <li key={skill.slug}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => onToggle(skill.slug)}
                  className={`${chip} transition-colors hover:border-accent focus-visible:border-accent focus-visible:outline-none motion-reduce:transition-none ${
                    on ? 'border-accent text-accent' : 'border-stroke/30'
                  }`}
                >
                  {skill.name}
                </button>
              </li>
            );
          })}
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
                  <ExternalLink
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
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
