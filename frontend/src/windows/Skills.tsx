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

function Group({ title, skills }: { title: string; skills: Skill[] }) {
  if (skills.length === 0) {
    return null;
  }
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-mono text-xs lowercase tracking-wide text-stroke/60">
        {title}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {skills.map((skill) => (
          <li
            key={skill.slug}
            className="flex items-center gap-2 border border-stroke/30 px-2 py-1 font-mono text-xs"
          >
            {skill.name}
            {skill.projectCount > 0 && (
              <span className="text-stroke/60">
                {skill.projectCount}
                <span className="sr-only"> projects use it</span>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Skills() {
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
        />
      ))}
    </div>
  );
}
