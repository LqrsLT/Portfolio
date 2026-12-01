import { accepts, parse, resolve, runInput, type RunDeps } from './run';
import { blank, cmd, line, text, type CommandResult, type Line } from './types';

// Claude Code's look on a machine that cannot run a model. Real commands still run,
// shown as tool calls. Anything else gets a canned answer pointing at one.

export interface ClaudeResult extends CommandResult {
  // the command that ran, printed as Terminal(<call>) above its output
  call?: string;
}

// the spinner picks one of these each time, the way the real one does
export const SPINNER_VERBS: readonly string[] = [
  'Clauding',
  'Pondering',
  'Noodling',
  'Percolating',
  'Ruminating',
  'Reticulating',
  'Moseying',
  'Simmering',
  'Overclocking',
  'Thermal throttling',
  'Swapping to the SD card',
  'Asking the Pi nicely',
];

export const SHORTCUTS: Line[] = [
  line(text('/ for commands        tab to complete')),
  line(text('up for history        esc to interrupt')),
  line(text('ctrl+l to clear       ctrl+c twice to exit')),
];

const SLASH: Record<string, () => ClaudeResult> = {
  '/help': () => ({
    lines: [
      line(text('Claude Code on a Raspberry Pi. Same terminal, nicer frame.')),
      blank(),
      line(cmd('/help'), text('    this')),
      line(cmd('/clear'), text('   empty the screen')),
      line(cmd('/model'), text('   which model is answering')),
      line(cmd('/cost'), text('    what this session cost')),
      line(cmd('/exit'), text('    back to the plain terminal')),
      blank(),
      line(
        text('Every terminal command still works, see '),
        cmd('help'),
        text('.'),
      ),
    ],
  }),
  '/clear': () => ({ lines: [], clear: true }),
  '/model': () => ({
    lines: [
      line(text('Model: none.')),
      line(
        text(
          'This is a Raspberry Pi 5 with 8 GB of memory. It serves a website, it does not run a language model. Every answer here was written in advance.',
        ),
      ),
    ],
  }),
  '/cost': () => ({
    lines: [
      line(text('Total cost:            $0.00')),
      line(text('Total duration (API):  0s')),
      line(text('Total code changes:    0 lines added, 0 lines removed')),
    ],
  }),
  '/exit': () => ({
    lines: [line(text('Back to the plain terminal.'))],
    mode: 'shell',
  }),
};

export const SLASH_COMMANDS: readonly string[] = Object.keys(SLASH);

// words that carry no topic, so they are never offered to find
const STOPWORDS = new Set([
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'how',
  'does',
  'did',
  'the',
  'and',
  'you',
  'your',
  'are',
  'can',
  'could',
  'would',
  'should',
  'have',
  'has',
  'this',
  'that',
  'with',
  'for',
  'about',
  'tell',
  'show',
  'give',
  'please',
  'lars',
  'his',
  'him',
  'any',
  'some',
  'there',
  'here',
  'from',
  'into',
  'like',
  'make',
  'write',
  'want',
  'know',
  'use',
  'used',
  'uses',
  'something',
  'thing',
  'things',
]);

// The longest word with a topic in it, the best guess at what to search for.
export function topicOf(input: string): string | null {
  const words = input
    .toLowerCase()
    .split(/[^a-z0-9+#-]+/)
    .filter((word) => word.length >= 3 && !STOPWORDS.has(word));
  if (words.length === 0) {
    return null;
  }
  return words.reduce((best, word) =>
    word.length > best.length ? word : best,
  );
}

interface Topic {
  words: readonly string[];
  reply: Line[];
}

const TOPICS: readonly Topic[] = [
  {
    words: [
      'hire',
      'hiring',
      'job',
      'vacancy',
      'intern',
      'internship',
      'recruit',
    ],
    reply: [
      line(
        text('Good instinct. Start with '),
        cmd('cv'),
        text(', then '),
        cmd('contact'),
        text('.'),
      ),
    ],
  },
  {
    words: ['hello', 'hi', 'hey', 'hoi', 'hallo'],
    reply: [
      line(
        text(
          'Hello! I am Claude, or at least I look like it. On a Pi this size I can run commands, not think. ',
        ),
        cmd('help'),
        text(' shows what works.'),
      ),
    ],
  },
  {
    words: ['project', 'projects', 'built', 'build'],
    reply: [line(text('Here is the list: '), cmd('projects'))],
  },
  {
    words: ['cv', 'resume', 'experience', 'education', 'study', 'school'],
    reply: [line(text('That is in the '), cmd('cv'), text('.'))],
  },
  {
    words: ['skill', 'skills', 'stack', 'languages', 'tech', 'tools'],
    reply: [line(text('Everything Lars works in: '), cmd('skills'))],
  },
  {
    words: ['model', 'llm', 'gpt', 'ai', 'real', 'fake', 'think'],
    reply: [
      line(
        text(
          'Honest answer: there is no model here. A Raspberry Pi 5 with 8 GB of memory runs this website and nothing much bigger. See ',
        ),
        cmd('/model'),
        text('.'),
      ),
    ],
  },
  {
    words: ['who'],
    reply: [
      line(
        text('Lars built this site. '),
        cmd('about'),
        text(' has the rest.'),
      ),
    ],
  },
];

// Free text in claude mode. A known topic gets its answer, anything else is handed
// to find, which is the one search this site really has.
export function reply(input: string): Line[] {
  const words = new Set(input.toLowerCase().split(/[^a-z]+/));
  const known = TOPICS.find((topic) =>
    topic.words.some((word) => words.has(word)),
  );
  if (known) {
    return known.reply;
  }

  const topic = topicOf(input);
  if (!topic) {
    return [
      line(
        text(
          'I would love to help, but this is a Raspberry Pi, not a data centre. Try ',
        ),
        cmd('help'),
        text('.'),
      ),
    ];
  }
  return [
    line(
      text('I cannot think on a Raspberry Pi, but I can search. Try '),
      cmd(`find ${topic}`),
      text('.'),
    ),
  ];
}

// The claude mode resolver. Slash commands and leaving are handled here, a real
// command runs through the normal registry, everything else is free text.
export async function runClaude(
  input: string,
  deps: RunDeps,
): Promise<ClaudeResult | null> {
  const parsed = parse(input);
  if (!parsed) {
    return null;
  }

  if (parsed.name === '?') {
    return { lines: SHORTCUTS };
  }
  if (parsed.name.startsWith('/')) {
    const slash = Object.hasOwn(SLASH, parsed.name)
      ? SLASH[parsed.name]
      : undefined;
    if (slash) {
      return slash();
    }
    return {
      lines: [
        line(
          text(`Unknown slash command: ${parsed.name}. Try `),
          cmd('/help'),
          text('.'),
        ),
      ],
    };
  }
  if (parsed.name === 'exit' || parsed.name === 'quit') {
    return SLASH['/exit']();
  }
  if (parsed.name === 'claude') {
    return { lines: [line(text('You are already talking to it. Sort of.'))] };
  }

  // "help me find the lamp" starts with a command but is a question
  const command = resolve(parsed.name, deps.registry);
  if (command && accepts(command, parsed)) {
    const result = await runInput(input, deps);
    return result && { ...result, call: input.trim() };
  }
  return { lines: reply(input) };
}

// Leaving, the same answer whether it was /exit or ctrl+c twice.
export function leaveClaude(): ClaudeResult {
  return SLASH['/exit']();
}
