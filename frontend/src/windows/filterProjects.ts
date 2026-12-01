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

// The list is projects, the jobs belong to the cv. Once something is picked a job
// that carries it joins in, or a skill only used at work filters to nothing.
export function listedProjects<T extends Pick<Project, 'skills' | 'kind'>>(
  projects: readonly T[],
  picked: readonly string[],
): T[] {
  if (picked.length === 0) {
    return projects.filter((project) => project.kind !== 'work');
  }
  return filterProjects(projects, picked);
}
