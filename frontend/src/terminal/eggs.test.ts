import { describe, expect, it } from 'vitest';
import { cowsayLines, wrap } from './eggs';

describe('wrap', () => {
  it('breaks on words within the width', () => {
    expect(wrap('the quick brown fox', 9)).toEqual(['the quick', 'brown fox']);
  });

  it('gives a word longer than the width a line of its own', () => {
    expect(wrap('a supercalifragilistic b', 5)).toEqual([
      'a',
      'supercalifragilistic',
      'b',
    ]);
  });
});

describe('cowsayLines', () => {
  it('moos when given nothing', () => {
    expect(cowsayLines('').slice(0, 3)).toEqual([
      ' _____',
      '< moo >',
      ' -----',
    ]);
  });

  it('draws a bubble with sides around several lines', () => {
    const said = cowsayLines(
      'there is no filesystem here, only a react tree, and it is read only',
    );
    expect(said[1].startsWith('/ ')).toBe(true);
    expect(said[2].startsWith('| ') || said[2].startsWith('\\ ')).toBe(true);
  });
});
