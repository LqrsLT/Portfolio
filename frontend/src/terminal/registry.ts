import type { Host, Project, ProjectSkill } from '../api/types';
import { CV_PDF, CV_PDF_AVAILABLE } from '../assets';
import { visibleSkills } from '../windows/visibleSkills';
import { yearRange } from '../windows/years';
import { isAbort } from './abort';
import { EGGS } from './eggs';
import { hostFacts } from './host';
import {
  byLanguage,
  languageFlag,
  matchCv,
  matchProjects,
  matchSkills,
} from './search';
import {
  blank,
  cmd,
  line,
  link,
  text,
  type Command,
  type CommandContext,
  type Line,
} from './types';

const GITHUB_URL = 'https://github.com/LqrsLT';

const LOGO = ['  _    _____', ' | |  |_   _|', ' | |__  | |', ' |____| |_|'];

// Each name runs the project filter for that skill, so the list is a way in too.
function listSkills(
  skills: readonly Pick<ProjectSkill, 'slug' | 'name'>[],
): Line[] {
  // one line per handful, so a long list still reads in a narrow terminal
  const perLine = 4;
  const lines: Line[] = [];
  for (let i = 0; i < skills.length; i += perLine) {
    const row = skills.slice(i, i + perLine);
    lines.push(
      line(
        ...row.flatMap((skill, at) => [
          cmd(`projects --lang ${skill.slug}`, skill.name),
          ...(at < row.length - 1 ? [text(', ')] : []),
        ]),
      ),
    );
  }
  return lines;
}

const help: Command = {
  name: 'help',
  summary: 'this list',
  run: () => {
    const listed = ORDER.map((name) => COMMANDS[name]);
    const width = Math.max(...listed.map((c) => c.name.length));
    return {
      lines: [
        line(text('click a command or type it, then press enter')),
        blank(),
        ...listed.map((c) =>
          line(
            cmd(c.name),
            text(`${' '.repeat(width - c.name.length + 2)}${c.summary}`),
          ),
        ),
        blank(),
        line(
          text('tab completes, ctrl+l clears. not every command is listed.'),
        ),
      ],
    };
  },
};

const about: Command = {
  name: 'about',
  summary: 'who Lars is',
  run: async ({ api, signal }) => {
    const data = await api.fetchAbout(signal);
    return { lines: [line(text(data.intro))] };
  },
};

// One row per project, titles clickable, columns lined up on the widest title. The
// domains are left off, the row is about what it is built with.
function projectRows(found: Project[]): Line[] {
  const width = Math.max(...found.map((p) => p.title.length));
  return found.map((p) =>
    line(
      text('  '),
      cmd(`open ${p.slug}`, p.title),
      text(
        `${' '.repeat(width - p.title.length + 2)}${p.skills
          .filter((s) => s.kind !== 'domain')
          .map((s) => s.name)
          .join(', ')}`,
      ),
    ),
  );
}

const projects: Command = {
  name: 'projects',
  summary: 'what Lars has built, --lang filters',
  usage: 'projects [--lang <skill>]',
  run: async ({ api, args, signal }) => {
    const all = await api.fetchProjects(signal);
    // the jobs live in the same table, and `cv` is where they belong
    const data = all.filter((p) => p.kind !== 'work');
    if (data.length === 0) {
      return { lines: [line(text('No projects to show yet.'))] };
    }

    const language = languageFlag(args);
    if (language !== null) {
      // a filter takes the jobs too, or a skill only used at work finds nothing
      const found = byLanguage(all, language);
      if (found.length === 0) {
        return {
          lines: [
            line(
              text(`Nothing written in "${language}". Try `),
              cmd('skills'),
              text(' for the full list.'),
            ),
          ],
        };
      }
      return {
        lines: [
          line(text(`projects in ${language}`)),
          blank(),
          ...projectRows(found),
        ],
      };
    }

    return {
      lines: [
        line(
          text('open a project by name, or filter with '),
          cmd('projects --lang c++'),
        ),
        blank(),
        ...data.map((p) =>
          line(
            text('  '),
            cmd(`open ${p.slug}`, p.title),
            text(`  ${yearRange(p.startYear, p.endYear)}`),
          ),
        ),
      ],
    };
  },
};

const find: Command = {
  name: 'find',
  summary: 'search the projects, skills and cv',
  usage: 'find <word>',
  run: async ({ api, args, signal }) => {
    const term = args.join(' ').trim();
    if (!term) {
      return {
        lines: [
          line(
            text('Give it something to look for, like '),
            cmd('find esp32'),
            text('.'),
          ),
        ],
      };
    }

    const [allProjects, allSkills, cvData] = await Promise.all([
      api.fetchProjects(signal),
      api.fetchSkills(signal),
      api.fetchCv(signal),
    ]);

    const foundProjects = matchProjects(allProjects, term);
    const foundSkills = matchSkills(visibleSkills(allSkills), term);
    const foundCv = matchCv(cvData, term);

    const lines: Line[] = [];
    if (foundProjects.length > 0) {
      lines.push(line(text('projects')), ...projectRows(foundProjects));
    }
    if (foundSkills.length > 0) {
      if (lines.length > 0) {
        lines.push(blank());
      }
      lines.push(
        line(text('skills')),
        ...listSkills(foundSkills).map((l) => line(text('  '), ...l.segments)),
      );
    }
    if (foundCv.length > 0) {
      if (lines.length > 0) {
        lines.push(blank());
      }
      lines.push(
        line(text('cv')),
        ...foundCv.map((hit) => line(text(`  ${hit}`))),
      );
    }

    if (lines.length === 0) {
      return {
        lines: [
          line(text(`Nothing here matches "${term}".`)),
          line(
            text('Try '),
            cmd('skills'),
            text(' or '),
            cmd('projects'),
            text('.'),
          ),
        ],
      };
    }
    return { lines };
  },
};

const open: Command = {
  name: 'open',
  summary: 'open one project',
  usage: 'open <project>',
  run: async ({ api, actions, args, signal }) => {
    const slug = args[0];
    if (!slug) {
      return {
        lines: [line(text('Which one? Try '), cmd('projects'), text('.'))],
      };
    }
    const data = await api.fetchProjects(signal);
    const project = data.find((p) => p.slug === slug);
    if (!project) {
      return {
        lines: [
          line(
            text(`No project called "${slug}". Try `),
            cmd('projects'),
            text('.'),
          ),
        ],
      };
    }
    actions.openProject(slug);
    return { lines: [line(text(`Opened ${project.title}.`))] };
  },
};

const skills: Command = {
  name: 'skills',
  summary: 'the tools Lars works in',
  run: async ({ api, signal }) => {
    const data = await api.fetchSkills(signal);
    // a skill nothing carries would filter to an empty list, so it stays plain
    const shown = visibleSkills(data);
    return {
      lines: [
        ...listSkills(shown.filter((s) => s.projectCount > 0)),
        ...shown
          .filter((s) => s.projectCount === 0)
          .map((s) => line(text(s.name))),
      ],
    };
  },
};

const cv: Command = {
  name: 'cv',
  summary: 'experience and education',
  run: async ({ api, signal }) => {
    const data = await api.fetchCv(signal);
    return {
      lines: [
        line(text(data.profile)),
        blank(),
        ...data.experience.map((job) =>
          line(
            text(
              `  ${yearRange(job.startYear, job.endYear)}  ${
                job.company ? `${job.title}, ${job.company}` : job.title
              }`,
            ),
          ),
        ),
        blank(),
        ...data.education.map((school) =>
          line(
            text(
              `  ${yearRange(school.startYear, school.endYear)}  ${school.degree}, ${school.school}`,
            ),
          ),
        ),
        // nothing to offer until the pdf is in the repo
        ...(CV_PDF_AVAILABLE
          ? [blank(), line(link('download the pdf', CV_PDF))]
          : []),
      ],
    };
  },
};

const contact: Command = {
  name: 'contact',
  summary: 'how to reach Lars',
  run: async ({ api, signal }) => {
    const data = await api.fetchAbout(signal);
    return {
      lines: [
        line(text('mail    '), link(data.email, `mailto:${data.email}`)),
        line(text('github  '), link(GITHUB_URL, GITHUB_URL)),
      ],
    };
  },
};

// Deliberately absent from help and from ORDER. It is not a feature of the site,
// it is the door Lars uses, and everything behind it needs a password anyway.
const admin: Command = {
  name: 'admin',
  summary: 'the editing window',
  run: ({ actions }) => {
    actions.openAdmin();
    return { lines: [line(text('Opened the admin window.'))] };
  },
};

const host: Command = {
  name: 'host',
  summary: 'the machine serving this page',
  run: async ({ api, signal }) => {
    const data = await api.fetchHost(signal);
    const facts = hostFacts(data);
    const width = Math.max(...facts.map(([label]) => label.length));
    return {
      lines: [
        line(text('this page is served by:')),
        blank(),
        ...facts.map(([label, value]) =>
          line(
            text(`  ${label}${' '.repeat(width - label.length + 2)}${value}`),
          ),
        ),
      ],
    };
  },
};

const clear: Command = {
  name: 'clear',
  summary: 'empty the screen',
  run: () => ({ lines: [], clear: true }),
};

const history: Command = {
  name: 'history',
  summary: 'what you ran so far',
  run: ({ history: past = [] }) => {
    if (past.length === 0) {
      return {
        lines: [line(text('Nothing yet. This is your first command.'))],
      };
    }
    const width = String(past.length).length;
    return {
      lines: past.map((input, i) =>
        line(text(`${String(i + 1).padStart(width)}  `), cmd(input)),
      ),
    };
  },
};

const man: Command = {
  name: 'man',
  summary: 'what a command does',
  usage: 'man <command>',
  run: ({ args }) => {
    const name = args[0];
    if (!name) {
      return {
        lines: [
          line(text('What manual page do you want? Try '), cmd('man find')),
        ],
      };
    }
    // the hidden ones stay hidden
    const command = ORDER.includes(name) ? COMMANDS[name] : undefined;
    if (!command) {
      return { lines: [line(text(`No manual entry for ${name}.`))] };
    }
    return {
      lines: [
        line(text('NAME')),
        line(text('    '), cmd(command.name), text(` - ${command.summary}`)),
        ...(command.usage
          ? [blank(), line(text('USAGE')), line(text(`    ${command.usage}`))]
          : []),
      ],
    };
  },
};

const echo: Command = {
  name: 'echo',
  summary: 'say it back',
  usage: 'echo <anything>',
  run: ({ rest }) => ({ lines: [line(text(rest))] }),
};

const date: Command = {
  name: 'date',
  summary: 'the time where you are',
  run: () => ({ lines: [line(text(new Date().toString()))] }),
};

const whoami: Command = {
  name: 'whoami',
  summary: 'who you are logged in as',
  run: () => ({
    lines: [
      line(text('guest')),
      line(
        text('Lars is the one who built this, see '),
        cmd('about'),
        text('.'),
      ),
    ],
  }),
};

const exit: Command = {
  name: 'exit',
  summary: 'close the terminal',
  run: ({ actions }) => {
    actions.closeTerminal();
    return { lines: [line(text('logout'))] };
  },
};

const ls: Command = {
  name: 'ls',
  summary: 'list projects',
  run: (ctx: CommandContext) => projects.run(ctx),
};

const grep: Command = {
  name: 'grep',
  summary: 'search everything',
  run: (ctx: CommandContext) => find.run(ctx),
};

const cat: Command = {
  name: 'cat',
  summary: 'print about or cv',
  usage: 'cat [about | cv]',
  run: (ctx: CommandContext) => {
    const what = ctx.args[0];
    if (what === 'cv') {
      return cv.run(ctx);
    }
    if (what === 'about' || what === undefined) {
      return about.run(ctx);
    }
    return { lines: [line(text(`Nothing here called "${what}".`))] };
  },
};

const FACT_LABEL_WIDTH = 9;

const neofetch: Command = {
  name: 'neofetch',
  summary: 'the site, in the usual format',
  run: async ({ api, signal }) => {
    let machine: Host | null = null;
    try {
      machine = await api.fetchHost(signal);
    } catch (cause) {
      // the live numbers are a bonus, the rest of the card still prints without them
      if (isAbort(cause)) {
        throw cause;
      }
    }

    const facts = [
      'lars@portfolio',
      '--------------',
      'wm       fake, hand rolled',
      'ui       react, typescript, tailwind',
      'api      c++23, crow, libpqxx',
      'db       postgres 16',
      ...(machine
        ? hostFacts(machine).map(
            ([label, value]) => `${label.padEnd(FACT_LABEL_WIDTH)}${value}`,
          )
        : ['host     raspberry pi, docker']),
    ];
    const rows = Math.max(LOGO.length, facts.length);
    const pad = Math.max(...LOGO.map((l) => l.length)) + 4;
    return {
      lines: Array.from({ length: rows }, (_, i) =>
        line(text(`${(LOGO[i] ?? '').padEnd(pad)}${facts[i] ?? ''}`)),
      ),
    };
  },
};

export const COMMANDS: Record<string, Command> = {
  ...EGGS,
  help,
  about,
  projects,
  find,
  skills,
  cv,
  contact,
  host,
  clear,
  history,
  open,
  admin,
  man,
  echo,
  date,
  whoami,
  exit,
  ls,
  grep,
  cat,
  neofetch,
};

// help prints in this order, not the object's: content commands first, then the
// shell ones and the unix forms. Anything left out is an easter egg. Exported so a
// client that drops one can reuse it.
export const ORDER: readonly string[] = [
  'help',
  'about',
  'projects',
  'find',
  'skills',
  'cv',
  'contact',
  'host',
  'open',
  'clear',
  'history',
  'man',
  'echo',
  'date',
  'whoami',
  'exit',
  'ls',
  'grep',
  'cat',
  'neofetch',
];

export const WELCOME: Line[] = [
  line(text('lars tokkie - portfolio terminal')),
  line(
    text('type '),
    cmd('help'),
    text(' or click it. every command here is clickable.'),
  ),
];
