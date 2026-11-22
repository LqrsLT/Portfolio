import type { Session } from 'ssh2';
import { connectChat, type ChatClient } from '../../frontend/src/chat/client';
import { isAbort } from '../../frontend/src/terminal/abort';
import { runInput } from '../../frontend/src/terminal/run';
import { line, text } from '../../frontend/src/terminal/types';
import { makeActions } from './actions';
import { renderLines } from './ansi';
import { api } from './api';
import { banner } from './banner';
import {
  CHAT_URL,
  DEFAULT_WIDTH,
  IDLE_TIMEOUT_MS,
  MAX_HISTORY,
  MAX_LINE_LENGTH,
  MAX_WIDTH,
  SESSION_TIMEOUT_MS,
} from './config';
import { SSH_COMMANDS } from './registry';
import { detectDepth, makeTheme, type Theme } from './theme';

const PROMPT = '> ';

// the longest colour and animal pair, so messages line up in a column
const HANDLE_WIDTH = 12;

// Handled by the session rather than the registry, because a command cannot hang
// up on its own caller.
const LEAVING = new Set(['exit', 'quit', 'logout', 'bye']);
const CLEAR_SCREEN = '\x1b[2J\x1b[H';

const CTRL_A = 0x01;
const CTRL_C = 0x03;
const CTRL_D = 0x04;
const CTRL_E = 0x05;
const CTRL_U = 0x15;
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
  let chat: ChatClient | null = null;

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
    chat?.close();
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
        actions: sessionActions,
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
        writePrompt();
        flushIncoming();
      }
    }
  }

  // Line editing state. A cursor, because arrow keys have to land somewhere.
  let cursor = 0;
  const history: string[] = [];
  let historyAt = 0;
  let draft = '';

  // \r to column 0, erase the line, then reprint. Correct while the input fits on
  // one screen row, which every command here does.
  const redraw = (): void => {
    term.write('\r\x1b[K');
    writePrompt();
    term.write(buffer);
    const back = buffer.length - cursor;
    if (back > 0) {
      term.write(`\x1b[${back}D`);
    }
  };

  const setLine = (next: string): void => {
    buffer = next;
    cursor = next.length;
    redraw();
  };

  const recall = (delta: number): void => {
    if (history.length === 0) {
      return;
    }
    if (historyAt === history.length) {
      draft = buffer;
    }
    const next = Math.min(history.length, Math.max(0, historyAt + delta));
    if (next === historyAt) {
      return;
    }
    historyAt = next;
    setLine(next === history.length ? draft : (history[next] as string));
  };

  const remember = (input: string): void => {
    if (input !== history[history.length - 1]) {
      history.push(input);
      if (history.length > MAX_HISTORY) {
        history.shift();
      }
    }
    historyAt = history.length;
    draft = '';
  };

  const pendingIncoming: string[] = [];

  // A message landing while someone is mid-word would smear their input, so the
  // line is erased, the message printed, and the prompt and buffer put back.
  function printIncoming(rendered: string): void {
    term.write('\r\x1b[K');
    term.write(rendered);
    redraw();
  }

  function showIncoming(rendered: string): void {
    if (closed) {
      return;
    }
    // output from a command in flight would interleave, so it waits for the prompt
    if (running) {
      pendingIncoming.push(rendered);
      return;
    }
    printIncoming(rendered);
  }

  function flushIncoming(): void {
    if (closed || pendingIncoming.length === 0) {
      return;
    }
    const held = pendingIncoming.join('');
    pendingIncoming.length = 0;
    printIncoming(held);
  }

  function said(handle: string, message: string, mine: boolean): string {
    const label = (mine ? 'you' : handle).padEnd(HANDLE_WIDTH);
    const coloured = mine ? term.theme.accent(label) : term.theme.muted(label);
    return renderLines([line(text(`${coloured}  ${message}`))], {
      theme: term.theme,
      width: term.width,
    });
  }

  chat = connectChat(CHAT_URL, {
    onSaid: (handle, message, mine) =>
      showIncoming(said(handle, message, mine)),
    onNotice: (message) => showIncoming(said('room', message, false)),
    onPresence: () => {},
  });
  const sessionActions = makeActions(chat);

  term.write(banner(term.width, term.theme));
  writePrompt();

  // Escape sequences arrive as separate bytes and can split across chunks, so the
  // parser holds its state between them.
  let escape: 'none' | 'esc' | 'csi' = 'none';
  let csi = '';

  const onCsi = (final: string, params: string): void => {
    if (final === 'A') {
      recall(-1);
    } else if (final === 'B') {
      recall(1);
    } else if (final === 'C') {
      if (cursor < buffer.length) {
        cursor += 1;
        term.write('\x1b[C');
      }
    } else if (final === 'D') {
      if (cursor > 0) {
        cursor -= 1;
        term.write('\x1b[D');
      }
    } else if (final === 'H' || params === '1') {
      cursor = 0;
      redraw();
    } else if (final === 'F' || params === '4') {
      cursor = buffer.length;
      redraw();
    } else if (params === '3') {
      // delete key removes forwards
      if (cursor < buffer.length) {
        buffer = buffer.slice(0, cursor) + buffer.slice(cursor + 1);
        redraw();
      }
    }
  };

  channel.on('data', (chunk: Buffer) => {
    touch();

    for (const byte of chunk) {
      if (escape === 'esc') {
        escape = byte === 0x5b ? 'csi' : 'none';
        csi = '';
        continue;
      }

      if (escape === 'csi') {
        const char = String.fromCharCode(byte);
        if (byte >= 0x40 && byte <= 0x7e) {
          escape = 'none';
          if (!running) {
            onCsi(char, csi.replace(/[^0-9]/g, ''));
          }
        } else {
          csi += char;
        }
        continue;
      }

      // A shell would clear the line here. This has to work for someone who has
      // never used a shell, and they expect ctrl-c to get them out.
      if (byte === CTRL_C) {
        if (running) {
          running.abort();
          buffer = '';
          cursor = 0;
          continue;
        }
        goodbye();
        return;
      }

      if (byte === CTRL_D) {
        goodbye();
        return;
      }

      if (byte === ESC) {
        escape = 'esc';
        continue;
      }

      // Input typed while a command is in flight would interleave with its output.
      if (running) {
        continue;
      }

      if (byte === CR || byte === LF) {
        const input = buffer;
        buffer = '';
        cursor = 0;
        term.write('\n');
        if (!input.trim()) {
          writePrompt();
          continue;
        }
        remember(input);
        if (LEAVING.has(input.trim().toLowerCase())) {
          goodbye();
          return;
        }
        void submit(input);
        continue;
      }

      if (byte === BACKSPACE || byte === DELETE) {
        if (cursor > 0) {
          buffer = buffer.slice(0, cursor - 1) + buffer.slice(cursor);
          cursor -= 1;
          redraw();
        }
        continue;
      }

      if (byte === CTRL_A) {
        cursor = 0;
        redraw();
        continue;
      }

      if (byte === CTRL_E) {
        cursor = buffer.length;
        redraw();
        continue;
      }

      if (byte === CTRL_U) {
        setLine('');
        continue;
      }

      if (byte < FIRST_PRINTABLE) {
        continue;
      }

      if (buffer.length >= MAX_LINE_LENGTH) {
        continue;
      }

      const char = String.fromCharCode(byte);
      if (cursor === buffer.length) {
        buffer += char;
        cursor += 1;
        term.write(char);
      } else {
        buffer = buffer.slice(0, cursor) + char + buffer.slice(cursor);
        cursor += 1;
        redraw();
      }
    }
  });

  channel.on('error', close);
  channel.on('close', close);
}
