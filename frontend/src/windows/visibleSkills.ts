import type { Skill } from '../api/types';

// A language or tool with no project reads as padding. Domains never have projects.
// The api keeps the full list, the admin window tags projects against it.
export function visibleSkills(skills: readonly Skill[]): Skill[] {
  return skills.filter(
    (skill) => skill.kind === 'domain' || skill.projectCount > 0,
  );
}
