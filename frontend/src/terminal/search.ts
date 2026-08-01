import { yearRange } from '../windows/years';
import type { Cv, Project, Skill } from '../api/types';

// Genuine shorthand only. Anything that is really a second name for a skill is a
// data question now, answered by the slug in the skills table.
const SKILL_ALIASES: Record<string, string> = {
  cplusplus: 'cpp',
  js: 'javascript',
  ts: 'typescript',
  py: 'python',
  sh: 'bash',
};

function has(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle);
}

// Terms come off the parser already lowercased, but nothing else should have to
// rely on that.
export function normalise(term: string): string {
  return term.trim().toLowerCase();
}

export function matchProjects(
  projects: readonly Project[],
  term: string,
): Project[] {
  const needle = normalise(term);
  return projects.filter((p) =>
    [
      p.title,
      p.slug,
      p.shortDescription,
      p.longDescription,
      ...p.skills.map((skill) => skill.name),
      ...p.skills.map((skill) => skill.slug),
    ].some((field) => has(field, needle)),
  );
}

export function matchSkills(skills: readonly Skill[], term: string): Skill[] {
  const needle = normalise(term);
  return skills.filter((s) => has(s.name, needle));
}

// Flattened to printable lines, because a cv hit is only useful with the job or
// the school it sits in.
export function matchCv(cv: Cv, term: string): string[] {
  const needle = normalise(term);
  const hits: string[] = [];

  if (has(cv.profile, needle)) {
    hits.push('profile');
  }

  for (const job of cv.experience) {
    const fields = [
      job.title,
      job.company ?? '',
      job.description,
      ...job.bullets,
    ];
    if (fields.some((field) => has(field, needle))) {
      const where = job.company ? `${job.title}, ${job.company}` : job.title;
      hits.push(`${yearRange(job.startYear, job.endYear)}  ${where}`);
    }
  }

  for (const school of cv.education) {
    if ([school.degree, school.school].some((field) => has(field, needle))) {
      hits.push(
        `${yearRange(school.startYear, school.endYear)}  ${school.degree}, ${school.school}`,
      );
    }
  }

  for (const item of cv.expertise) {
    if (has(item, needle)) {
      hits.push(item);
    }
  }

  return hits;
}

export function byLanguage(
  projects: readonly Project[],
  language: string,
): Project[] {
  const needle = normalise(language);
  const wanted = SKILL_ALIASES[needle] ?? needle;
  return projects.filter((p) =>
    p.skills.some(
      (skill) =>
        skill.slug === wanted ||
        normalise(skill.name) === wanted ||
        has(skill.name, wanted),
    ),
  );
}

// Reads "--lang python" or "-l python" out of a command's arguments.
export function languageFlag(args: readonly string[]): string | null {
  const at = args.findIndex((a) => a === '--lang' || a === '-l');
  if (at === -1) {
    return null;
  }
  return args[at + 1] ?? '';
}
