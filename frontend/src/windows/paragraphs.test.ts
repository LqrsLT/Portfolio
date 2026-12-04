import { describe, expect, it } from 'vitest';
import { paragraphs } from './paragraphs';

describe('paragraphs', () => {
  it('keeps one paragraph as it is', () => {
    expect(paragraphs('One line of copy.')).toEqual(['One line of copy.']);
  });

  it('splits on a blank line', () => {
    expect(paragraphs('First.\n\nSecond.')).toEqual(['First.', 'Second.']);
  });

  it('treats a line of spaces or a windows line end as blank', () => {
    expect(paragraphs('First.\r\n  \r\nSecond.')).toEqual([
      'First.',
      'Second.',
    ]);
  });

  it('keeps a single line break inside its paragraph', () => {
    expect(paragraphs('One\nparagraph.')).toEqual(['One\nparagraph.']);
  });

  it('drops empty paragraphs and the space around them', () => {
    expect(paragraphs('\n\n  First.  \n\n\n\nSecond.\n\n')).toEqual([
      'First.',
      'Second.',
    ]);
  });

  it('gives nothing for empty copy', () => {
    expect(paragraphs('')).toEqual([]);
  });
});
