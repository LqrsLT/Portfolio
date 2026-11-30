import { describe, expect, it } from 'vitest';
import { slugFromHash } from './hash';

describe('slugFromHash', () => {
  it('reads a plain slug', () => {
    expect(slugFromHash('#esread')).toBe('esread');
  });

  it('reads a dashed slug', () => {
    expect(slugFromHash('#project-alpha')).toBe('project-alpha');
  });

  it('accepts a slug without the hash prefix', () => {
    expect(slugFromHash('esread')).toBe('esread');
  });

  it('treats an empty hash as no deep link', () => {
    expect(slugFromHash('')).toBeNull();
    expect(slugFromHash('#')).toBeNull();
  });

  it('rejects anything that is not slug shaped', () => {
    expect(slugFromHash('#Not A Slug')).toBeNull();
    expect(slugFromHash('#trailing-')).toBeNull();
    expect(slugFromHash('#/path/like')).toBeNull();
    expect(slugFromHash('#<script>')).toBeNull();
  });
});
