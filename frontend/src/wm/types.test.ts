import { describe, expect, it } from 'vitest';
import { detailId, detailSlugOf, isSlug, windowMeta } from './types';

describe('detail ids', () => {
  it('round trips a slug', () => {
    expect(detailSlugOf(detailId('esread'))).toBe('esread');
  });

  it('finds no slug in a fixed window', () => {
    expect(detailSlugOf('map')).toBeNull();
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
  it('lets a project open in its own window', () => {
    const meta = windowMeta('detail:esread');
    expect(meta?.poppable).toBe(true);
    expect(meta?.closable).toBe(true);
  });

  it('has nothing for a slug that is not shaped like one', () => {
    expect(windowMeta('detail:../etc/passwd')).toBeUndefined();
  });

  it('keeps the base tiles out of their own window', () => {
    expect(windowMeta('about')?.poppable).toBe(false);
    expect(windowMeta('cv')?.poppable).toBe(false);
  });
});
