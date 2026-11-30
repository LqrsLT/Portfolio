import type { Project } from '../api/types';

// Every picked skill has to be on the project, so each pick narrows the list.
export function filterProjects<T extends Pick<Project, 'skills'>>(
  projects: readonly T[],
  picked: readonly string[],
): T[] {
  return projects.filter((project) =>
    picked.every((slug) => project.skills.some((skill) => skill.slug === slug)),
  );
}
