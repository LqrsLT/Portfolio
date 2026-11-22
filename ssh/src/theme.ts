// The site's palette, degraded to whatever the visitor's terminal can show.
// Shapes stay ASCII, so colour is the only thing that varies.

export type Depth = 'none' | 'basic' | 'ansi256' | 'truecolor';

export const RESET = '\x1b[0m';
const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';
const UNDERLINE = '\x1b[4m';

// #22d3ee. xterm 45 is #00d7ff, the closest the 256 palette gets.
const ACCENT = { rgb: '38;2;34;211;238', x256: '38;5;45', basic: '36' };
// Secondary text. Dim alone is unreadable on some terminals, so pair it with grey.
const MUTED = { rgb: '38;2;138;138;150', x256: '38;5;245', basic: '2' };

export function detectDepth(term: string, colorterm: string): Depth {
  if (/truecolor|24bit/i.test(colorterm)) {
    return 'truecolor';
  }
  if (/256color/i.test(term)) {
    return 'ansi256';
  }
  if (/color|xterm|screen|tmux|rxvt|linux|vt100/i.test(term)) {
    return 'basic';
  }
  return 'none';
}

function code(
  swatch: { rgb: string; x256: string; basic: string },
  depth: Depth,
): string {
  if (depth === 'truecolor') {
    return `\x1b[${swatch.rgb}m`;
  }
  if (depth === 'ansi256') {
    return `\x1b[${swatch.x256}m`;
  }
  if (depth === 'basic') {
    return `\x1b[${swatch.basic}m`;
  }
  return '';
}

export interface Theme {
  depth: Depth;
  accent: (text: string) => string;
  muted: (text: string) => string;
  heading: (text: string) => string;
  typeable: (text: string) => string;
}

export function makeTheme(depth: Depth): Theme {
  const wrap = (open: string) => (text: string) =>
    open === '' ? text : `${open}${text}${RESET}`;

  const accent = code(ACCENT, depth);
  const muted = depth === 'none' ? '' : code(MUTED, depth) || DIM;

  return {
    depth,
    accent: wrap(accent),
    muted: wrap(muted),
    heading: wrap(depth === 'none' ? '' : `${BOLD}${accent}`),
    // Underlined even without colour, so it still reads as an offer.
    typeable: wrap(depth === 'none' ? UNDERLINE : `${accent}${UNDERLINE}`),
  };
}
