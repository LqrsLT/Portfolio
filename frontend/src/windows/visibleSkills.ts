import type { Skill } from '../api/types';

// A language or tool with no project reads as padding. A domain stays either way,
// it is a claim the cv makes too. The api keeps the full list, the admin window tags
// projects against it.
export function visibleSkills(skills: readonly Skill[]): Skill[] {
  return skills.filter(
    (skill) => skill.kind === 'domain' || skill.projectCount > 0,
  );
}
