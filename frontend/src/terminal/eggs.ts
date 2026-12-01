import { isAbort } from './abort';
import {
  blank,
  cmd,
  line,
  text,
  type Command,
  type Line,
  type Stunt,
} from './types';
import { VIM_SPLASH } from './vim';

// None of these are in help or man. They are here to be found.

const claude: Command = {
  name: 'claude',
  summary: 'claude code, on a pi',
  run: () => ({ lines: [], mode: 'claude' }),
};

const sudo: Command = {
  name: 'sudo',
  summary: 'ask nicely',
  takesArgs: true,
  run: ({ rest }) => {
    // xkcd 149
    if (rest.toLowerCase() === 'make me a sandwich') {
      return { lines: [line(text('Okay.'))] };
    }
    return {
      lines: [
        line(
          text(
            'guest is not in the sudoers file. This incident will be reported.',
          ),
        ),
      ],
    };
  },
};

const make: Command = {
  name: 'make',
  summary: 'build something',
  takesArgs: true,
  run: ({ rest }) => {
    if (rest.toLowerCase() === 'me a sandwich') {
      return { lines: [line(text('What? Make it yourself.'))] };
    }
    return {
      lines: [
        line(
          text('make: *** No targets specified and no makefile found.  Stop.'),
        ),
      ],
    };
  },
};

const rm: Command = {
  name: 'rm',
  summary: 'delete things',
  takesArgs: true,
  run: ({ args }) => {
    if (args.some((arg) => /^-[a-z]*r[a-z]*$/.test(arg))) {
      return {
        lines: [
          line(
            text('Nice try. There is no filesystem here, only a React tree.'),
          ),
        ],
      };
    }
    return {
      lines: [line(text('rm: permission denied. This site is read-only.'))],
    };
  },
};

const vim: Command = {
  name: 'vim',
  summary: 'the editor',
  // a file name is fine, vim opens empty either way
  takesArgs: true,
  run: () => ({ lines: VIM_SPLASH, mode: 'vim' }),
};

const quitVim: Command = {
  name: ':q',
  summary: 'leave vim',
  run: () => ({ lines: [line(text('You escaped vim. Very few do.'))] }),
};

const emacs: Command = {
  name: 'emacs',
  summary: 'the other editor',
  takesArgs: true,
  run: () => ({
    lines: [
      line(
        text('emacs wants more than the 8 GB this Pi has. Try '),
        cmd('vim'),
      ),
    ],
  }),
};

const nano: Command = {
  name: 'nano',
  summary: 'the friendly editor',
  takesArgs: true,
  run: () => ({
    lines: [
      line(text('A sensible choice. Sadly there is nothing here to edit.')),
    ],
  }),
};

const coffee: Command = {
  name: 'coffee',
  summary: 'brew some',
  // RFC 2324
  run: () => ({
    lines: [
      line(text("418 I'm a teapot. This server refuses to brew coffee.")),
    ],
  }),
};

const PING_COUNT = 3;

const ping: Command = {
  name: 'ping',
  summary: 'how far away the server is',
  run: async ({ api, signal }) => {
    const lines: Line[] = [
      line(text('PING api, the machine serving this page')),
    ];
    let received = 0;
    for (let seq = 1; seq <= PING_COUNT; seq++) {
      const start = performance.now();
      try {
        await api.fetchHost(signal);
      } catch (cause) {
        if (isAbort(cause)) {
          throw cause;
        }
        lines.push(line(text(`seq=${seq} no reply`)));
        continue;
      }
      received++;
      const ms = (performance.now() - start).toFixed(1);
      lines.push(line(text(`reply from api: seq=${seq} time=${ms} ms`)));
    }
    lines.push(blank(), line(text(`${PING_COUNT} sent, ${received} received`)));
    return { lines };
  },
};

const BUBBLE_WIDTH = 32;

// greedy word wrap, a word longer than the bubble gets a line to itself
export function wrap(words: string, width: number): string[] {
  const rows: string[] = [];
  let current = '';
  for (const word of words.split(/\s+/).filter(Boolean)) {
    if (current && current.length + word.length + 1 > width) {
      rows.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  return current ? [...rows, current] : rows;
}

const COW = [
  '        \\   ^__^',
  '         \\  (oo)\\_______',
  '            (__)\\       )\\/\\',
  '                ||----w |',
  '                ||     ||',
];

export function cowsayLines(said: string): string[] {
  const rows = wrap(said || 'moo', BUBBLE_WIDTH);
  const width = Math.max(...rows.map((row) => row.length));
  const edge = (left: string, right: string, row: string) =>
    `${left} ${row.padEnd(width)} ${right}`;
  const body =
    rows.length === 1
      ? [edge('<', '>', rows[0])]
      : rows.map((row, i) =>
          i === 0
            ? edge('/', '\\', row)
            : i === rows.length - 1
              ? edge('\\', '/', row)
              : edge('|', '|', row),
        );
  return [
    ` ${'_'.repeat(width + 2)}`,
    ...body,
    ` ${'-'.repeat(width + 2)}`,
    ...COW,
  ];
}

const cowsay: Command = {
  name: 'cowsay',
  summary: 'a cow says it',
  takesArgs: true,
  run: ({ rest }) => ({
    lines: cowsayLines(rest).map((row) => line(text(row))),
  }),
};

export const FORTUNES: readonly string[] = [
  'There are only two hard things in computer science: cache invalidation and naming things. - Phil Karlton',
  'Talk is cheap. Show me the code. - Linus Torvalds',
  'Any fool can write code that a computer can understand. Good programmers write code that humans can understand. - Martin Fowler',
  'Simplicity is prerequisite for reliability. - Edsger W. Dijkstra',
  'Weeks of coding can save you hours of planning.',
  'It works on my machine. Here, the machine is a Raspberry Pi.',
  'Real programmers count from 0.',
  'The magic smoke is what makes electronics work. Ask the first RGB lamp driver.',
];

const fortune: Command = {
  name: 'fortune',
  summary: 'a saying',
  run: () => ({
    lines: [line(text(FORTUNES[Math.floor(Math.random() * FORTUNES.length)]))],
  }),
};

const TRAIN = [
  '      o O O',
  '    o   ____',
  '   ___|[]|_n__n_I_c',
  '  |___||__|###|____}',
  '   O-O--O-O+++--O-O',
];

const sl: Command = {
  name: 'sl',
  summary: 'a typo for ls',
  run: () => ({
    lines: [
      ...TRAIN.map((row) => line(text(row))),
      blank(),
      line(text('Choo choo. You probably meant '), cmd('ls'), text('.')),
    ],
  }),
};

const xyzzy: Command = {
  name: 'xyzzy',
  summary: 'a magic word',
  run: () => ({ lines: [line(text('Nothing happens.'))] }),
};

const answer: Command = {
  name: '42',
  summary: 'the answer',
  run: () => ({ lines: [line(text('Yes. But what was the question?'))] }),
};

const hire: Command = {
  name: 'hire',
  summary: 'the right idea',
  run: () => ({
    lines: [
      line(text('Excellent taste.')),
      line(
        text('Start with '),
        cmd('cv'),
        text(', then '),
        cmd('contact'),
        text('.'),
      ),
    ],
  }),
};

const hello: Command = {
  name: 'hello',
  summary: 'say hi',
  run: () => ({
    lines: [
      line(text('Hi there. Type '), cmd('help'), text(' to look around.')),
    ],
  }),
};

const STUNTS: Record<string, { move: Stunt; said: string }> = {
  'a barrel roll': { move: 'barrel-roll', said: 'Wheee.' },
  'a flip': { move: 'flip', said: 'Hup.' },
};

const doIt: Command = {
  name: 'do',
  summary: 'do something',
  takesArgs: true,
  run: ({ rest, actions }) => {
    const asked = rest.toLowerCase().replace(/\s+/g, ' ');
    const stunt = Object.hasOwn(STUNTS, asked) ? STUNTS[asked] : undefined;
    if (stunt) {
      actions.stunt(stunt.move);
      return { lines: [line(text(stunt.said))] };
    }
    return { lines: [line(text('Do what?'))] };
  },
};

const matrix: Command = {
  name: 'matrix',
  summary: 'take the red pill',
  run: () => ({
    lines: [
      line(text('Wake up, guest...')),
      line(text('The Matrix has you...')),
      line(text('Follow the white rabbit: '), cmd('projects')),
    ],
  }),
};

const git: Command = {
  name: 'git',
  summary: 'version control',
  takesArgs: true,
  run: ({ args }) => {
    if (args[0] === 'blame') {
      return { lines: [line(text('It was Lars. It is always Lars.'))] };
    }
    return {
      lines: [
        line(
          text('Not a repository. The real ones are linked from '),
          cmd('contact'),
        ),
      ],
    };
  },
};

export const EGGS: Record<string, Command> = {
  claude,
  sudo,
  make,
  rm,
  vim,
  vi: vim,
  nvim: vim,
  ':q': quitVim,
  ':q!': quitVim,
  ':wq': quitVim,
  ':x': quitVim,
  emacs,
  nano,
  coffee,
  brew: coffee,
  ping,
  cowsay,
  fortune,
  sl,
  xyzzy,
  '42': answer,
  hire,
  hello,
  hi: hello,
  hey: hello,
  do: doIt,
  matrix,
  git,
};
