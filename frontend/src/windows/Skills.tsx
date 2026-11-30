import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchSkills } from '../api/client';
import { useApi } from '../state/useApi';
import type { Skill, SkillKind } from '../api/types';
import { visibleSkills } from './visibleSkills';

// domains are the broad claims and have no projects under them, so they read as
// their own group rather than as unused technologies
const GROUPS: readonly { kind: SkillKind; title: string }[] = [
  { kind: 'language', title: 'languages' },
  { kind: 'tool', title: 'tools' },
  { kind: 'domain', title: 'domains' },
];

interface GroupProps {
  title: string;
  skills: Skill[];
  picked: readonly string[];
  onToggle?: (slug: string) => void;
}

function Group({ title, skills, picked, onToggle }: GroupProps) {
  if (skills.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-mono text-xs lowercase tracking-wide text-stroke/60">
        {title}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {skills.map((skill) => {
          const label = (
            <>
              {skill.name}
              {skill.projectCount > 0 && (
                <span className="text-stroke/60">
                  {skill.projectCount}
                  <span className="sr-only"> projects use it</span>
                </span>
              )}
            </>
          );
          const chip =
            'flex items-center gap-2 border px-2 py-1 font-mono text-xs';
          if (!onToggle) {
            return (
              <li key={skill.slug} className={`${chip} border-stroke/30`}>
                {label}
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
                {label}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

interface SkillsProps {
  picked: readonly string[];
  onToggle: (slug: string) => void;
}

export default function Skills({ picked, onToggle }: SkillsProps) {
  const { data, error, loading, retry } = useApi(fetchSkills);

  if (loading) {
    return <WindowSkeleton lines={2} />;
  }
  if (error) {
    return <WindowError message={error} onRetry={retry} />;
  }

  const shown = visibleSkills(data ?? []);

  return (
    <div className="flex flex-col gap-4">
      {GROUPS.map((group) => (
        <Group
          key={group.kind}
          title={group.title}
          skills={shown.filter((skill) => skill.kind === group.kind)}
          picked={picked}
          // domains have no projects, picking one could only empty the list
          onToggle={group.kind === 'domain' ? undefined : onToggle}
        />
      ))}
    </div>
  );
}
