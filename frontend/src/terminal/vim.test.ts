import { describe, expect, it } from 'vitest';
import { runVim } from './vim';

const said = (input: string) =>
  runVim(input)
    .lines.map((l) => l.segments.map((s) => s.text).join(''))
    .join('\n');

describe('runVim', () => {
  it('lets go on a quit, with or without the colon', () => {
    for (const quit of [':q', 'q', ':wq', ':q!', ':qa', ':x']) {
      expect(runVim(quit).mode, quit).toBe('shell');
    }
  });

  it('keeps hold of anything else', () => {
    expect(runVim('exit').mode).toBeUndefined();
    expect(said('exit')).toBe('E492: Not an editor command: exit');
    expect(runVim('help').mode).toBeUndefined();
  });

  it('does nothing on an empty line', () => {
    expect(runVim('  ')).toEqual({ lines: [] });
  });
});
