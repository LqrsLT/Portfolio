import { line, text, type CommandResult, type Line } from './types';

// An empty vim buffer, cut down to fit a terminal tile.
export const VIM_SPLASH: Line[] = [
  line(text('~')),
  line(text('~          VIM - Vi IMproved')),
  line(text('~')),
  line(text('~     type  :q<Enter>  to exit')),
  line(text('~')),
];

// what vim itself says when ctrl+c is tried on it
export const VIM_CTRL_C: Line = line(
  text('Type  :qa  and press <Enter> to exit Vim'),
);

const QUITS = new Set(['q', 'q!', 'qa', 'qa!', 'wq', 'wq!', 'wqa', 'x']);

// Inside vim only a quit gets out. The colon is optional, the prompt shows one.
export function runVim(input: string): CommandResult {
  const typed = input.trim().replace(/^:/, '');
  if (!typed) {
    return { lines: [] };
  }
  if (QUITS.has(typed)) {
    return {
      lines: [line(text('You escaped vim. Very few do.'))],
      mode: 'shell',
    };
  }
  return { lines: [line(text(`E492: Not an editor command: ${typed}`))] };
}
