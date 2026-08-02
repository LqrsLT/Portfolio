import { isAbort } from './abort';
import { COMMANDS } from './registry';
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
}

// Input is split and looked up, never evaluated.
export function parse(input: string): ParsedInput | null {
  const words = input.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return null;
  }
  return { name: words[0], args: words.slice(1) };
}

// The registry is an argument so a non-browser client can swap the commands that
// drive windows. The web terminal never passes one.
export function resolve(
  name: string,
  registry: Record<string, Command> = COMMANDS,
): Command | undefined {
  return registry[name];
}

function unknown(name: string): CommandResult {
  return {
    lines: [
      line(text(`I do not know "${name}".`)),
      line(
        text('Try '),
        cmd('help'),
        text(' to see what this terminal understands.'),
      ),
    ],
  };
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
    return unknown(parsed.name);
  }

  try {
    return await command.run({ api, actions, args: parsed.args, signal });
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
