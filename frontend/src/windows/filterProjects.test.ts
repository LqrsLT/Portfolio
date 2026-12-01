import { describe, expect, it } from 'vitest';
import { filterProjects, listedProjects } from './filterProjects';

const tagged = (slug: string, skills: string[]) => ({
  slug,
  skills: skills.map((s) => ({ slug: s, name: s, kind: 'tool' as const })),
});

const PROJECTS = [
  tagged('rgb-lamp', ['cpp', 'python', 'esp-idf', 'matter']),
  tagged('printer', ['cpp', 'esp-idf', 'matter']),
  tagged('site', ['typescript']),
];

const slugs = (picked: string[]) =>
  filterProjects(PROJECTS, picked).map((p) => p.slug);

describe('filterProjects', () => {
  it('keeps everything with nothing picked', () => {
    expect(slugs([])).toEqual(['rgb-lamp', 'printer', 'site']);
  });

  it('keeps only projects carrying every pick', () => {
    expect(slugs(['cpp', 'esp-idf', 'matter'])).toEqual([
      'rgb-lamp',
      'printer',
    ]);
    expect(slugs(['cpp', 'python', 'esp-idf', 'matter'])).toEqual(['rgb-lamp']);
  });

  it('can come up empty', () => {
    expect(slugs(['typescript', 'matter'])).toEqual([]);
  });
});

describe('listedProjects', () => {
  const JOBS = [
    { ...tagged('site', ['typescript', 'react']), kind: 'project' as const },
    { ...tagged('lamp', ['cpp']), kind: 'project' as const },
    { ...tagged('internship', ['java', 'react']), kind: 'work' as const },
  ];
  const listed = (picked: string[]) =>
    listedProjects(JOBS, picked).map((p) => p.slug);

  it('leaves the jobs out with nothing picked', () => {
    expect(listed([])).toEqual(['site', 'lamp']);
  });

  it('lets a job in once it carries every pick', () => {
    expect(listed(['java'])).toEqual(['internship']);
    expect(listed(['react'])).toEqual(['site', 'internship']);
    expect(listed(['cpp'])).toEqual(['lamp']);
  });
});
