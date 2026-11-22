import type { Theme } from './theme';

// Downsampled from the rendered artwork in ../Logo rather than redrawn, so it keeps
// the ring's gap at the bottom right. Nothing animates, see the note in PLAN.md.
const LOGO = [
  '         #############         ',
  '      ####           ####      ',
  '    ####               ####    ',
  '  #########         #########  ',
  ' ##   ##  ####   ####  ##  ### ',
  ' ##    ##    #####    ##    ## ',
  '##      ##  #######  ##      ##',
  '##       ####     ####       ##',
  '##       ####     ####       ##',
  '##      ##  #######  ##      ##',
  ' ##    ##    #####    ##     # ',
  ' ###  ##  ####   ####  ##      ',
  '  #########         ######     ',
  '    ####               ####    ',
  '      ####           ####      ',
  '         #############         ',
];

const LOGO_WIDTH = 31;
const GUTTER = 4;
const NAME = 'LARS TOKKIE';
const TAGLINE = 'the portfolio, in a terminal';

// Which logo row each line of text sits against, so the block reads as centred.
const TEXT_ROWS = 2;

function hints(theme: Theme): string[] {
  return [
    `type ${theme.typeable('help')} to see what this understands`,
    theme.muted('ctrl-c or exit to leave'),
  ];
}

function beside(theme: Theme): string[] {
  const text = [theme.heading(NAME), theme.muted(TAGLINE), '', ...hints(theme)];

  const pad = ' '.repeat(GUTTER);
  return LOGO.map((row, index) => {
    const line = text[index - TEXT_ROWS];
    const drawn = theme.accent(row);
    return line ? `${drawn}${pad}${line}` : drawn;
  });
}

function stacked(theme: Theme): string[] {
  return [
    ...LOGO.map((row) => theme.accent(row)),
    '',
    theme.heading(NAME),
    theme.muted(TAGLINE),
    '',
    ...hints(theme),
  ];
}

function plain(theme: Theme): string[] {
  return [theme.heading(NAME), theme.muted(TAGLINE), '', ...hints(theme)];
}

export function banner(width: number, theme: Theme): string {
  const sideBySide = LOGO_WIDTH + GUTTER + TAGLINE.length;

  let body: string[];
  if (width >= sideBySide) {
    body = beside(theme);
  } else if (width >= LOGO_WIDTH) {
    body = stacked(theme);
  } else {
    body = plain(theme);
  }

  return ['', ...body, ''].join('\n') + '\n';
}
