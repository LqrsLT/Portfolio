import { describe, expect, it } from 'vitest';
import type { Skill } from '../api/types';
import { visibleSkills } from './visibleSkills';

const SKILLS: Skill[] = [
  { slug: 'cpp', name: 'C++', kind: 'language', projectCount: 2 },
  { slug: 'rust', name: 'Rust', kind: 'language', projectCount: 0 },
  { slug: 'docker', name: 'Docker', kind: 'tool', projectCount: 1 },
  { slug: 'git', name: 'Git', kind: 'tool', projectCount: 0 },
  { slug: 'embedded', name: 'Embedded', kind: 'domain', projectCount: 0 },
];

describe('visibleSkills', () => {
  it('drops languages and tools with no project and keeps domains', () => {
    expect(visibleSkills(SKILLS).map((s) => s.slug)).toEqual([
      'cpp',
      'docker',
      'embedded',
    ]);
  });

  it('keeps the order it was given', () => {
    const reversed = [...SKILLS].reverse();
    expect(visibleSkills(reversed).map((s) => s.slug)).toEqual([
      'embedded',
      'docker',
      'cpp',
    ]);
  });
});
