import { describe, expect, it } from 'vitest';
import { BASE_TILES } from './layout';
import { clampSeam, seamsFor, slotsFor } from './seams';
import type { WindowId } from './types';

const DETAIL_TILES: readonly WindowId[] = [...BASE_TILES, 'detail'];

function seam(tiles: readonly WindowId[], id: string, splits = {}) {
  return seamsFor(tiles, splits).find((s) => s.id === id)!;
}

describe('seamsFor', () => {
  it('gives the base set one column seam and three row seams', () => {
    const ids = seamsFor(BASE_TILES).map((s) => s.id);
    expect(ids).toEqual(['columns', 'left-top', 'left-bottom', 'right-top']);
  });

  it('splits the detail set into three columns', () => {
    const ids = seamsFor(DETAIL_TILES).map((s) => s.id);
    expect(ids).toContain('columns-1');
    expect(ids).toContain('columns-2');
    expect(ids).not.toContain('columns');
  });

  it('has no seams for a set with no template', () => {
    expect(seamsFor(['about', 'cv'])).toEqual([]);
  });

  it('runs a row seam only as far as the column it lives in', () => {
    const rows = seam(BASE_TILES, 'left-top');
    expect(rows.from).toBe(0);
    expect(rows.to).toBe(0.5);
    // and it follows the column seam when that one moves
    expect(seam(BASE_TILES, 'left-top', { columns: 0.7 }).to).toBe(0.7);
  });

  it('keeps a seam from crossing the one below it', () => {
    const top = seam(BASE_TILES, 'left-top');
    const bottom = seam(BASE_TILES, 'left-bottom');
    expect(top.max).toBeLessThan(bottom.at);
    expect(bottom.min).toBeGreaterThan(top.at);
  });
});

describe('slotsFor', () => {
  it('leaves no gap and no overlap between stacked tiles', () => {
    const slots = slotsFor(BASE_TILES)!;
    const about = slots.about!;
    const skills = slots.skills!;
    const terminal = slots.terminal!;
    expect(about.y + about.h).toBeCloseTo(skills.y);
    expect(skills.y + skills.h).toBeCloseTo(terminal.y);
    expect(terminal.y + terminal.h).toBeCloseTo(1);
  });

  it('moves both neighbours when a seam moves', () => {
    const slots = slotsFor(BASE_TILES, { 'left-top': 0.3 })!;
    expect(slots.about!.h).toBeCloseTo(0.3);
    expect(slots.skills!.y).toBeCloseTo(0.3);
    expect(slots.skills!.h).toBeCloseTo(0.4);
  });

  it('widens one column by narrowing the other', () => {
    const slots = slotsFor(BASE_TILES, { columns: 0.65 })!;
    expect(slots.about!.w).toBeCloseTo(0.65);
    expect(slots.projects!.x).toBeCloseTo(0.65);
    expect(slots.projects!.w).toBeCloseTo(0.35);
  });

  it('pulls an impossible value back to where it may stand', () => {
    const slots = slotsFor(BASE_TILES, { columns: 5 })!;
    expect(slots.about!.w).toBeCloseTo(0.8);
    expect(slots.projects!.w).toBeCloseTo(0.2);
  });

  it('ignores a seam this template does not have', () => {
    const plain = slotsFor(BASE_TILES)!;
    expect(slotsFor(BASE_TILES, { 'columns-2': 0.9 })).toEqual(plain);
  });

  it('carries a shared seam over when a project opens', () => {
    const detail = slotsFor(DETAIL_TILES, { 'left-top': 0.25 })!;
    expect(detail.about!.h).toBeCloseTo(0.25);
  });

  it('is null for a set with no template', () => {
    expect(slotsFor(['about', 'cv'])).toBeNull();
  });
});

describe('clampSeam', () => {
  it('holds a value inside its range', () => {
    const s = seam(BASE_TILES, 'columns');
    expect(clampSeam(s, 0.9)).toBe(s.max);
    expect(clampSeam(s, 0)).toBe(s.min);
    expect(clampSeam(s, 0.55)).toBe(0.55);
  });
});
