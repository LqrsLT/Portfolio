import { describe, expect, it } from 'vitest';
import { EMPTY, toBody, toDraft } from './adminDraft';
import type { Project } from '../api/types';

const project: Project = {
  slug: 'esread',
  kind: 'project',
  company: null,
  title: 'ESRead',
  startYear: 2026,
  endYear: null,
  shortDescription: 'short',
  longDescription: 'long',
  skills: [{ slug: 'cpp', name: 'C++', kind: 'language' }],
  links: [
    { label: 'ESRead/ESRead', url: 'https://github.com/ESRead/ESRead', type: 'github' },
  ],
};

describe('admin draft', () => {
  // The backend deletes a project's links only when the key is there. Sending an
  // empty array instead of nothing wiped every project's links on save.
  it('leaves links and bullets out of the body entirely', () => {
    const body = toBody(toDraft(project));
    expect('links' in body).toBe(false);
    expect('bullets' in body).toBe(false);
  });

  it('leaves them out for a project that has none either', () => {
    const body = toBody(EMPTY);
    expect(Object.keys(body).sort()).toEqual([
      'company',
      'endYear',
      'kind',
      'longDescription',
      'shortDescription',
      'skills',
      'slug',
      'startYear',
      'title',
    ]);
  });

  it('sends skills, which the form can edit, as a real array', () => {
    expect(toBody(toDraft(project)).skills).toEqual(['cpp']);
  });

  it('turns a round trip through the form back into the same row', () => {
    const body = toBody(toDraft(project));
    expect(body).toMatchObject({
      slug: 'esread',
      kind: 'project',
      company: null,
      title: 'ESRead',
      startYear: 2026,
      endYear: null,
    });
  });

  it('only sends a company for a work row', () => {
    const work = { ...EMPTY, kind: 'work' as const, company: ' Digitect ' };
    expect(toBody(work).company).toBe('Digitect');
    expect(toBody({ ...work, kind: 'project' }).company).toBeNull();
  });

  it('keeps a blank year as null rather than a NaN', () => {
    const body = toBody({ ...EMPTY, startYear: '', endYear: '2026' });
    expect(body.startYear).toBeNull();
    expect(body.endYear).toBe(2026);
  });
});
