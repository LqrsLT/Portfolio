import type { Session } from 'ssh2';
import { isAbort } from '../../frontend/src/terminal/abort';
import { runInput } from '../../frontend/src/terminal/run';
import { actions } from './actions';
import { renderLines } from './ansi';
import { api } from './api';
import { banner } from './banner';
import {
  DEFAULT_WIDTH,
  IDLE_TIMEOUT_MS,
  MAX_LINE_LENGTH,
  MAX_WIDTH,
  SESSION_TIMEOUT_MS,
} from './config';
import { SSH_COMMANDS } from './registry';
import { detectDepth, makeTheme, type Theme } from './theme';

const PROMPT = '> ';

// Handled by the session rather than the registry, because a command cannot hang
// up on its own caller.
const LEAVING = new Set(['exit', 'quit', 'logout', 'bye']);
const CLEAR_SCREEN = '\x1b[2J\x1b[H';

const CTRL_C = 0x03;
const CTRL_D = 0x04;
const BACKSPACE = 0x08;
const DELETE = 0x7f;
const CR = 0x0d;
const LF = 0x0a;
const ESC = 0x1b;
const FIRST_PRINTABLE = 0x20;

interface Terminal {
  write: (text: string) => void;
  end: () => void;
  readonly width: number;
  readonly theme: Theme;
}

// A session is one visitor typing lines. It never touches a shell or a file, so
// everything below is about reading characters and printing text back.
export function startSession(session: Session): void {
  let width = DEFAULT_WIDTH;
  let termName = '';
  let colorterm = '';

  // Clients that forward COLORTERM tell us truecolor is safe. Most do not.
  session.on('env', (accept, _reject, info) => {
    if (info.key === 'COLORTERM') {
      colorterm = info.val;
    }
    accept?.();
  });

  session.on('pty', (accept, _reject, info) => {
    width = clampWidth(info.cols);
    // ssh2 sends the term name but its type definitions leave it out
    termName = (info as typeof info & { term?: string }).term ?? '';
    accept?.();
  });

  session.on('window-change', (accept, _reject, info) => {
    width = clampWidth(info.cols);
    accept?.();
  });

  session.on('shell', (accept) => {
    const channel = accept();
    const theme = makeTheme(detectDepth(termName, colorterm));

    const term: Terminal = {
      write: (text) => channel.write(text.replace(/\n/g, '\r\n')),
      end: () => channel.end(),
      get width() {
        return width;
      },
      get theme() {
        return theme;
      },
    };

    runShell(term, channel);
  });
}

function clampWidth(cols: number): number {
  if (!Number.isFinite(cols) || cols <= 0) {
    return DEFAULT_WIDTH;
  }
  return Math.min(cols, MAX_WIDTH);
}

function runShell(term: Terminal, channel: NodeJS.ReadWriteStream): void {
  let buffer = '';
  let closed = false;
  let running: AbortController | null = null;

  const writePrompt = (): void => term.write(term.theme.accent(PROMPT));

  const goodbye = (): void => {
    term.write(`\n${term.theme.muted('thanks for stopping by.')}\n`);
    close();
  };

  const close = (): void => {
    if (closed) {
      return;
    }
    closed = true;
    clearTimeout(hardStop);
    clearTimeout(idle);
    running?.abort();
    term.end();
  };

  const hardStop = setTimeout(() => {
    term.write('\nSession limit reached. Come back any time.\n');
    close();
  }, SESSION_TIMEOUT_MS);

  let idle = setTimeout(close, IDLE_TIMEOUT_MS);
  const touch = (): void => {
    clearTimeout(idle);
    idle = setTimeout(close, IDLE_TIMEOUT_MS);
  };

  async function submit(input: string): Promise<void> {
    const controller = new AbortController();
    running = controller;

    try {
      const result = await runInput(input, {
        api,
        actions,
        signal: controller.signal,
        registry: SSH_COMMANDS,
      });

      if (closed) {
        return;
      }

      if (result?.clear) {
        term.write(CLEAR_SCREEN);
      } else if (result) {
        term.write(
          renderLines(result.lines, { theme: term.theme, width: term.width }),
        );
      }
    } catch (cause) {
      // an abort is ctrl-c or the session ending, and neither is worth printing
      if (!isAbort(cause) && !closed) {
        term.write('Something went wrong running that.\n');
      }
    } finally {
      running = null;
      if (!closed) {
        term.write(PROMPT);
      }
    }
  }

  term.write(banner(term.width, term.theme));
  writePrompt();

  channel.on('data', (chunk: Buffer) => {
    touch();

    for (const byte of chunk) {
      // A shell would clear the line here. This has to work for someone who has
      // never used a shell, and they expect ctrl-c to get them out.
      if (byte === CTRL_C) {
        if (running) {
          running.abort();
          buffer = '';
          continue;
        }
        goodbye();
        return;
      }

      if (byte === CTRL_D) {
        goodbye();
        return;
      }

      // Input typed while a command is in flight would interleave with its output.
      if (running) {
        continue;
      }

      if (byte === CR || byte === LF) {
        const input = buffer;
        buffer = '';
        term.write('\n');
        if (!input.trim()) {
          writePrompt();
          continue;
        }
        if (LEAVING.has(input.trim().toLowerCase())) {
          goodbye();
          return;
        }
        void submit(input);
        continue;
      }

      if (byte === BACKSPACE || byte === DELETE) {
        if (buffer.length > 0) {
          buffer = buffer.slice(0, -1);
          // back up, overwrite with a space, back up again
          term.write('\b \b');
        }
        continue;
      }

      // Arrow keys and the rest of the escape sequences are not handled yet, and
      // printing their bytes would corrupt the line.
      if (byte === ESC || byte < FIRST_PRINTABLE) {
        continue;
      }

      if (buffer.length >= MAX_LINE_LENGTH) {
        continue;
      }

      const char = String.fromCharCode(byte);
      buffer += char;
      term.write(char);
    }
  });

  channel.on('error', close);
  channel.on('close', close);
}
