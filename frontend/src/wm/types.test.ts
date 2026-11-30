import { describe, expect, it } from 'vitest';
import { detailId, detailSlugOf, isSlug, windowMeta } from './types';

describe('detail ids', () => {
  it('round trips a slug', () => {
    expect(detailSlugOf(detailId('esread'))).toBe('esread');
  });

  it('finds no slug in a fixed window', () => {
    expect(detailSlugOf('about')).toBeNull();
  });
});

describe('isSlug', () => {
  it('accepts the slugs the database actually holds', () => {
    for (const slug of ['esread', 'esread-android', 'portfolio-site']) {
      expect(isSlug(slug), slug).toBe(true);
    }
  });

  it('rejects anything that could not have come from the database', () => {
    for (const value of ['', '../etc/passwd', '<script>', 'ESRead', 'a b']) {
      expect(isSlug(value), value).toBe(false);
    }
  });
});

describe('windowMeta', () => {
  it('lets a project be closed', () => {
    expect(windowMeta('detail:esread')?.closable).toBe(true);
  });

  it('has nothing for a slug that is not shaped like one', () => {
    expect(windowMeta('detail:../etc/passwd')).toBeUndefined();
  });

  it('keeps the base tiles on the desk', () => {
    expect(windowMeta('about')?.closable).toBe(false);
    expect(windowMeta('cv')?.closable).toBe(false);
  });
});
