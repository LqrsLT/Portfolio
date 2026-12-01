import { isAbort } from './abort';
import { COMMANDS, ORDER } from './registry';
import { suggest } from './suggest';
import {
  cmd,
  line,
  text,
  type Command,
  type CommandActions,
  type CommandApi,
  type CommandResult,
} from './types';

const FAILURE_MESSAGE = 'Could not load this right now.';

export interface ParsedInput {
  name: string;
  args: string[];
  rest: string;
}

// Input is split and looked up, never evaluated. `args` is lowercased because
// every lookup wants it that way; `rest` is not, so prose keeps its case.
export function parse(input: string): ParsedInput | null {
  const trimmed = input.trim();
  const words = trimmed.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return null;
  }
  const gap = trimmed.search(/\s/);
  return {
    name: words[0],
    args: words.slice(1),
    rest: gap === -1 ? '' : trimmed.slice(gap + 1).trim(),
  };
}

// The registry is an argument so a non-browser client can swap the commands that
// drive windows. The web terminal never passes one.
export function resolve(
  name: string,
  registry: Record<string, Command> = COMMANDS,
): Command | undefined {
  // own keys only, or "constructor" would find Object's
  return Object.hasOwn(registry, name) ? registry[name] : undefined;
}

function unknown(name: string, rest: string): CommandResult {
  // only listed commands are offered, a typo should not give an easter egg away
  const near = suggest(name, ORDER);
  const retyped = near && (rest ? `${near} ${rest}` : near);
  return {
    lines: [
      line(text(`I do not know "${name}".`)),
      retyped
        ? line(text('Did you mean '), cmd(retyped), text('?'))
        : line(
            text('Try '),
            cmd('help'),
            text(' to see what this terminal understands.'),
          ),
    ],
  };
}

// A command that takes nothing after its name, given more. The whole line is what
// was meant, so it is not run with the rest dropped. Offered back: the command on
// its own, and the next word too when that is a command.
function extraWords(name: string, rest: string): CommandResult {
  const next = rest.split(/\s+/)[0].toLowerCase();
  const options = [
    name,
    ...(next !== name && ORDER.includes(next) ? [next] : []),
  ];
  return {
    lines: [
      line(text(`I do not know "${name} ${rest}".`)),
      line(
        text('Did you mean '),
        ...options.flatMap((option, i) => [
          ...(i > 0 ? [text(' or ')] : []),
          cmd(option),
        ]),
        text('?'),
      ),
    ],
  };
}

// Whether this input is a whole command: the name, and only what it takes.
export function accepts(command: Command, parsed: ParsedInput): boolean {
  return Boolean(command.takesArgs) || parsed.rest === '';
}

export interface RunDeps {
  api: CommandApi;
  actions: CommandActions;
  signal?: AbortSignal;
  registry?: Record<string, Command>;
}

// Returns null for empty input so the shell can echo the prompt and stop there.
export async function runInput(
  input: string,
  { api, actions, signal, registry }: RunDeps,
): Promise<CommandResult | null> {
  const parsed = parse(input);
  if (!parsed) {
    return null;
  }

  const command = resolve(parsed.name, registry);
  if (!command) {
    return unknown(parsed.name, parsed.rest);
  }
  if (!accepts(command, parsed)) {
    return extraWords(parsed.name, parsed.rest);
  }

  try {
    return await command.run({
      api,
      actions,
      args: parsed.args,
      rest: parsed.rest,
      signal,
    });
  } catch (cause) {
    // an abort is the terminal going away, not something to print
    if (isAbort(cause)) {
      throw cause;
    }
    const message = cause instanceof Error ? cause.message : FAILURE_MESSAGE;
    return {
      lines: [line(text(message)), line(text('Try that again in a moment.'))],
    };
  }
}
