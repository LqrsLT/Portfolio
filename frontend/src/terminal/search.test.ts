import { describe, expect, it } from 'vitest';
import type { Cv, Project, Skill } from '../api/types';
import {
  byLanguage,
  languageFlag,
  matchCv,
  matchProjects,
  matchSkills,
} from './search';

function project(over: Partial<Project>): Project {
  return {
    slug: 'slug',
    kind: 'project',
    company: null,
    title: 'Title',
    startYear: 2026,
    endYear: null,
    shortDescription: '',
    longDescription: '',
    skills: [],
    links: [],
    ...over,
  };
}

const PROJECTS: Project[] = [
  project({
    slug: 'esread',
    title: 'ESRead',
    shortDescription: 'an e-reader on an esp32',
    skills: [{ slug: 'cpp', name: 'C++', kind: 'language' }],
  }),
  project({
    slug: 'worldmap',
    title: 'WorldMap',
    longDescription: 'topographic models from elevation data',
    skills: [{ slug: 'python', name: 'Python', kind: 'language' }],
  }),
];

const SKILLS: Skill[] = [
  { slug: 'cpp', name: 'C++', kind: 'language', projectCount: 3 },
  { slug: 'esp-idf', name: 'ESP-IDF', kind: 'tool', projectCount: 2 },
  { slug: 'go', name: 'Go', kind: 'language', projectCount: 1 },
];

const CV: Cv = {
  contact: { email: 'a@b.c', location: 'Utrecht', languages: ['Dutch'] },
  profile: 'Systems and embedded developer in training.',
  experience: [
    {
      slug: 'digitect',
      title: 'Software Developer Intern',
      company: 'Digitect',
      startYear: 2024,
      endYear: null,
      description: 'Java tooling',
      bullets: ['Built tools that convert YAML into Java classes'],
    },
  ],
  education: [
    {
      degree: 'Technische Informatica',
      school: 'Hogeschool Utrecht',
      startYear: 2023,
      endYear: 2027,
    },
  ],
  expertise: ['C++23'],
  references: [],
};

describe('byLanguage', () => {
  it('takes the skill slug the database uses', () => {
    expect(byLanguage(PROJECTS, 'cpp').map((p) => p.slug)).toEqual(['esread']);
  });

  it('still takes the name a person would type', () => {
    expect(byLanguage(PROJECTS, 'C++').map((p) => p.slug)).toEqual(['esread']);
    expect(byLanguage(PROJECTS, 'python').map((p) => p.slug)).toEqual([
      'worldmap',
    ]);
  });
});

describe('matchProjects', () => {
  it('matches a title, a slug, a description and a language', () => {
    expect(matchProjects(PROJECTS, 'esread').map((p) => p.slug)).toEqual([
      'esread',
    ]);
    expect(matchProjects(PROJECTS, 'esp32').map((p) => p.slug)).toEqual([
      'esread',
    ]);
    expect(matchProjects(PROJECTS, 'elevation').map((p) => p.slug)).toEqual([
      'worldmap',
    ]);
    expect(matchProjects(PROJECTS, 'python').map((p) => p.slug)).toEqual([
      'worldmap',
    ]);
  });

  it('ignores case', () => {
    expect(matchProjects(PROJECTS, 'ESREAD')).toHaveLength(1);
  });

  it('returns nothing for a term that is nowhere', () => {
    expect(matchProjects(PROJECTS, 'cobol')).toEqual([]);
  });
});

describe('matchSkills', () => {
  it('matches on a partial name', () => {
    expect(matchSkills(SKILLS, 'esp').map((s) => s.name)).toEqual(['ESP-IDF']);
  });
});

describe('matchCv', () => {
  it('names the job a bullet belongs to', () => {
    expect(matchCv(CV, 'yaml')).toEqual([
      '2024-  Software Developer Intern, Digitect',
    ]);
  });

  it('matches the school and the profile and the expertise', () => {
    expect(matchCv(CV, 'hogeschool')).toEqual([
      '2023-2027  Technische Informatica, Hogeschool Utrecht',
    ]);
    expect(matchCv(CV, 'embedded')).toEqual(['profile']);
    expect(matchCv(CV, 'c++')).toEqual(['C++23']);
  });

  it('returns nothing when the cv has no hit', () => {
    expect(matchCv(CV, 'cobol')).toEqual([]);
  });
});

describe('byLanguage', () => {
  it('takes the name as written', () => {
    expect(byLanguage(PROJECTS, 'python').map((p) => p.slug)).toEqual([
      'worldmap',
    ]);
  });

  it('takes the shorthand people type', () => {
    expect(byLanguage(PROJECTS, 'cpp').map((p) => p.slug)).toEqual(['esread']);
    expect(byLanguage(PROJECTS, 'py').map((p) => p.slug)).toEqual(['worldmap']);
  });
});

describe('languageFlag', () => {
  it('reads both spellings of the flag', () => {
    expect(languageFlag(['--lang', 'python'])).toBe('python');
    expect(languageFlag(['-l', 'go'])).toBe('go');
  });

  it('is null when the flag is absent', () => {
    expect(languageFlag(['whatever'])).toBeNull();
  });

  it('is an empty string when the flag has no value', () => {
    expect(languageFlag(['--lang'])).toBe('');
  });
});
