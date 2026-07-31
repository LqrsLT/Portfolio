import { describe, expect, it } from 'vitest';
import {
  assignSlots,
  BASE_WINDOWS,
  clampSeam,
  framesFor,
  seamsFor,
  slotsFor,
} from './seams';
import { detailId, type WindowId } from './types';

const ESREAD = detailId('esread');
const ESCAM = detailId('escam');
const WITH_DETAIL: readonly WindowId[] = [...BASE_WINDOWS, ESREAD];

function seam(windows: readonly WindowId[], id: string, splits = {}) {
  return seamsFor(windows, splits).find((s) => s.id === id)!;
}

describe('seamsFor', () => {
  it('gives the base set one column seam and three row seams', () => {
    const ids = seamsFor(BASE_WINDOWS).map((s) => s.id);
    expect(ids).toEqual(['columns', 'left-top', 'left-bottom', 'right-top']);
  });

  it('splits into three columns once a project is open', () => {
    const ids = seamsFor(WITH_DETAIL).map((s) => s.id);
    expect(ids).toContain('columns-1');
    expect(ids).toContain('columns-2');
    expect(ids).not.toContain('columns');
  });

  it('runs a row seam only as far as the column it lives in', () => {
    const rows = seam(BASE_WINDOWS, 'left-top');
    expect(rows.from).toBe(0);
    expect(rows.to).toBe(0.5);
    // and it follows the column seam when that one moves
    expect(seam(BASE_WINDOWS, 'left-top', { columns: 0.7 }).to).toBe(0.7);
  });

  it('keeps a seam from crossing the one below it', () => {
    const top = seam(BASE_WINDOWS, 'left-top');
    const bottom = seam(BASE_WINDOWS, 'left-bottom');
    expect(top.max).toBeLessThan(bottom.at);
    expect(bottom.min).toBeGreaterThan(top.at);
  });
});

describe('framesFor', () => {
  it('leaves no gap and no overlap down a column', () => {
    const frames = framesFor(BASE_WINDOWS)!;
    expect(frames.l1.y + frames.l1.h).toBeCloseTo(frames.l2.y);
    expect(frames.l2.y + frames.l2.h).toBeCloseTo(frames.l3.y);
    expect(frames.l3.y + frames.l3.h).toBeCloseTo(1);
  });

  it('moves both neighbours when a seam moves', () => {
    const frames = framesFor(BASE_WINDOWS, { 'left-top': 0.3 })!;
    expect(frames.l1.h).toBeCloseTo(0.3);
    expect(frames.l2.y).toBeCloseTo(0.3);
    expect(frames.l2.h).toBeCloseTo(0.4);
  });

  it('widens one column by narrowing the other', () => {
    const frames = framesFor(BASE_WINDOWS, { columns: 0.65 })!;
    expect(frames.l1.w).toBeCloseTo(0.65);
    expect(frames.r1.x).toBeCloseTo(0.65);
    expect(frames.r1.w).toBeCloseTo(0.35);
  });

  it('pulls an impossible value back to where it may stand', () => {
    const frames = framesFor(BASE_WINDOWS, { columns: 5 })!;
    expect(frames.l1.w).toBeCloseTo(0.8);
    expect(frames.r1.w).toBeCloseTo(0.2);
  });

  it('ignores a seam this template does not have', () => {
    expect(framesFor(BASE_WINDOWS, { 'columns-2': 0.9 })).toEqual(
      framesFor(BASE_WINDOWS),
    );
  });

  it('carries a shared seam over when a project opens', () => {
    expect(framesFor(WITH_DETAIL, { 'left-top': 0.25 })!.l1.h).toBeCloseTo(
      0.25,
    );
  });
});

describe('slotsFor', () => {
  it('grows a slot when a project opens', () => {
    expect(slotsFor(BASE_WINDOWS)).toEqual(['l1', 'l2', 'l3', 'r1', 'r2']);
    expect(slotsFor(WITH_DETAIL)).toContain('m1');
  });
});

describe('assignSlots', () => {
  it('seats every window in its own place by default', () => {
    expect(assignSlots(BASE_WINDOWS, BASE_WINDOWS)).toEqual({
      l1: 'about',
      l2: 'skills',
      l3: 'terminal',
      r1: 'projects',
      r2: 'cv',
    });
  });

  it('seats a project window whatever its slug is', () => {
    expect(assignSlots(WITH_DETAIL, WITH_DETAIL).r1).toBe(ESREAD);
  });

  it('honours a placement over the default', () => {
    const seated = assignSlots(BASE_WINDOWS, BASE_WINDOWS, {
      l3: 'cv',
      r2: 'terminal',
    });
    expect(seated.l3).toBe('cv');
    expect(seated.r2).toBe('terminal');
    expect(seated.l1).toBe('about');
  });

  it('leaves the slot of a floating window empty', () => {
    const tiled = BASE_WINDOWS.filter((id) => id !== 'terminal');
    const seated = assignSlots(BASE_WINDOWS, tiled);
    expect(seated.l3).toBeUndefined();
    expect(Object.values(seated)).not.toContain('terminal');
  });

  it('never loses a window to a placement that cannot hold', () => {
    const seated = assignSlots(BASE_WINDOWS, BASE_WINDOWS, {
      l1: 'cv',
      r2: 'cv',
    });
    expect(Object.values(seated).sort()).toEqual([...BASE_WINDOWS].sort());
  });

  it('ignores a window that is not on this workspace', () => {
    const seated = assignSlots(BASE_WINDOWS, BASE_WINDOWS, { l1: ESCAM });
    expect(Object.values(seated).sort()).toEqual([...BASE_WINDOWS].sort());
  });
});

describe('clampSeam', () => {
  it('holds a value inside its range', () => {
    const s = seam(BASE_WINDOWS, 'columns');
    expect(clampSeam(s, 0.9)).toBe(s.max);
    expect(clampSeam(s, 0)).toBe(s.min);
    expect(clampSeam(s, 0.55)).toBe(0.55);
  });
});
