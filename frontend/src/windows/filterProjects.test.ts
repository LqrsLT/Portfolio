import { describe, expect, it } from 'vitest';
import { filterProjects } from './filterProjects';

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
