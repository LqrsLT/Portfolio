import type { Line, Segment } from '../../frontend/src/terminal/types';
import type { Theme } from './theme';

export interface RenderOptions {
  theme: Theme;
  width: number;
}

// Colour codes and hyperlink wrappers take no space on screen, so they must not
// count towards a line's width.
const INVISIBLE = /\x1b\[[0-9;]*m|\x1b\]8;;.*?\x1b\\/g;

function visibleLength(text: string): number {
  return text.replace(INVISIBLE, '').length;
}

// Long prose is one Line with no newlines in it, so the wrapping happens here.
export function wrap(rendered: string, width: number): string[] {
  if (visibleLength(rendered) <= width) {
    return [rendered];
  }

  const indentMatch = /^ +/.exec(rendered);
  const indent = indentMatch ? indentMatch[0] : '';
  const out: string[] = [];
  let current = '';

  for (const word of rendered.trimStart().split(' ')) {
    if (current === '') {
      current = indent + word;
      continue;
    }
    if (visibleLength(current) + 1 + visibleLength(word) <= width) {
      current += ` ${word}`;
      continue;
    }
    out.push(current);
    current = indent + word;
  }

  if (current !== '') {
    out.push(current);
  }
  return out;
}

// A command segment is clickable on the web. Here it is something to type, so it
// carries the accent and an underline.
function renderSegment(segment: Segment, theme: Theme): string {
  if (segment.kind === 'text') {
    return segment.text;
  }

  if (segment.kind === 'command') {
    // The web prints the label because the label is clickable. Here the visitor has
    // to type it, and a slug rarely matches its title, so print what they type.
    return theme.typeable(segment.run);
  }

  const { text, href } = segment;
  if (theme.depth === 'none') {
    // A link nobody can click still has to be readable. The href only earns its
    // space when the label does not already say it.
    const redundant = text === href || href === `mailto:${text}`;
    return redundant ? text : `${text} (${href})`;
  }
  // OSC 8 hyperlink, ignored by terminals that do not know it
  return `\x1b]8;;${href}\x1b\\${theme.typeable(text)}\x1b]8;;\x1b\\`;
}

export function renderLine(line: Line, options: RenderOptions): string {
  return line.segments
    .map((segment) => renderSegment(segment, options.theme))
    .join('');
}

type CommandSegment = Extract<Segment, { kind: 'command' }>;

interface Row {
  prefix: string;
  command: CommandSegment;
  rest: Segment[];
}

// The shared code padded its columns to fit the label, and we print the longer run
// text instead, so the padding has to be recomputed or the column drifts.
function asRow(line: Line): Row | null {
  const segments = line.segments;
  let index = 0;
  let prefix = '';

  const first = segments[0];
  if (first && first.kind === 'text' && /^ +$/.test(first.text)) {
    prefix = first.text;
    index = 1;
  }

  const command = segments[index];
  if (!command || command.kind !== 'command') {
    return null;
  }

  const next = segments[index + 1];
  if (!next || next.kind !== 'text') {
    return null;
  }

  const gap = /^ {2,}/.exec(next.text);
  if (!gap) {
    return null;
  }

  const trimmed: Segment = { ...next, text: next.text.slice(gap[0].length) };
  return { prefix, command, rest: [trimmed, ...segments.slice(index + 2)] };
}

const HANGING_INDENT = 4;

function renderRow(
  row: Row,
  column: number,
  hanging: boolean,
  options: RenderOptions,
): string[] {
  const { theme } = options;
  const head = row.prefix + renderSegment(row.command, theme);
  // The trailing column is detail behind the thing you type, so it sits back.
  const rest = row.rest
    .map((segment) =>
      segment.kind === 'text'
        ? theme.muted(segment.text)
        : renderSegment(segment, theme),
    )
    .join('');

  if (rest === '') {
    return [head];
  }

  if (!hanging) {
    const typed = row.prefix.length + row.command.run.length;
    return [head + ' '.repeat(Math.max(2, column - typed)) + rest];
  }

  const indent = ' '.repeat(Math.min(column, HANGING_INDENT));
  return [head, ...wrap(indent + rest, options.width)];
}

function rowFits(row: Row, column: number, options: RenderOptions): boolean {
  const typed = row.prefix.length + row.command.run.length;
  const rest = row.rest
    .map((segment) => renderSegment(segment, options.theme))
    .join('');
  if (rest === '') {
    return true;
  }
  return (
    typed + Math.max(2, column - typed) + visibleLength(rest) <= options.width
  );
}

export function renderLines(lines: Line[], options: RenderOptions): string {
  if (lines.length === 0) {
    return '';
  }

  const rows = lines.map(asRow);
  const out: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const row = rows[i];
    const line = lines[i];
    if (!row || !line) {
      // Table rows are left alone. Wrapping them would break the column.
      if (line) {
        out.push(...wrap(renderLine(line, options), options.width));
      } else {
        out.push('');
      }
      continue;
    }

    // Every neighbouring row shares one column, so the widest decides it.
    let end = i;
    while (rows[end + 1]) {
      end += 1;
    }
    let column = 0;
    for (let j = i; j <= end; j += 1) {
      const group = rows[j];
      if (group) {
        column = Math.max(
          column,
          group.prefix.length + group.command.run.length + 2,
        );
      }
    }
    // One row too wide makes the whole group hang, so a table never shows two
    // shapes at once.
    let hanging = false;
    for (let j = i; j <= end; j += 1) {
      const group = rows[j];
      if (group && !rowFits(group, column, options)) {
        hanging = true;
      }
    }
    for (let j = i; j <= end; j += 1) {
      const group = rows[j];
      if (group) {
        out.push(...renderRow(group, column, hanging, options));
      }
    }
    i = end;
  }

  return out.join('\n') + '\n';
}
