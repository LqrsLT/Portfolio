import type { Project, ProjectKind } from '../api/types';

export interface Draft {
  slug: string;
  kind: ProjectKind;
  company: string;
  title: string;
  startYear: string;
  endYear: string;
  shortDescription: string;
  longDescription: string;
  skills: string[];
}

export const EMPTY: Draft = {
  slug: '',
  kind: 'project',
  company: '',
  title: '',
  startYear: '',
  endYear: '',
  shortDescription: '',
  longDescription: '',
  skills: [],
};

export function toDraft(project: Project): Draft {
  return {
    slug: project.slug,
    kind: project.kind,
    company: project.company ?? '',
    title: project.title,
    startYear: project.startYear === null ? '' : String(project.startYear),
    endYear: project.endYear === null ? '' : String(project.endYear),
    shortDescription: project.shortDescription,
    longDescription: project.longDescription,
    skills: project.skills.map((skill) => skill.slug),
  };
}

// Years stay text so a half-typed one is not a number yet. No links or bullets key
// on purpose: absent means leave those tables alone, an empty array would wipe them.
export function toBody(draft: Draft) {
  return {
    slug: draft.slug.trim(),
    kind: draft.kind,
    company: draft.kind === 'work' ? draft.company.trim() : null,
    title: draft.title.trim(),
    startYear: draft.startYear === '' ? null : Number(draft.startYear),
    endYear: draft.endYear === '' ? null : Number(draft.endYear),
    shortDescription: draft.shortDescription,
    longDescription: draft.longDescription,
    skills: draft.skills,
  };
}
