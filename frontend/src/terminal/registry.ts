import type { Project } from '../api/types';
import { yearRange } from '../windows/years';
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

const GITHUB_URL = 'https://github.com/LarsLT';
const CV_PDF = '/cv.pdf';

const LOGO = ['  _    _____', ' | |  |_   _|', ' | |__  | |', ' |____| |_|'];

function listSkills(names: string[]): Line[] {
  // one line per handful, so a long list still reads in a narrow terminal
  const perLine = 4;
  const lines: Line[] = [];
  for (let i = 0; i < names.length; i += perLine) {
    lines.push(line(text(names.slice(i, i + perLine).join(', '))));
  }
  return lines;
}

const help: Command = {
  name: 'help',
  summary: 'this list',
  run: () => {
    const listed = ORDER.map((name) => COMMANDS[name]).filter((c) => !c.hidden);
    const width = Math.max(...listed.map((c) => c.name.length));
    return {
      lines: [
        line(text('click a command or type it, then press enter')),
        blank(),
        ...listed.map((c) =>
          line(cmd(c.name), text(`${' '.repeat(width - c.name.length + 2)}${c.summary}`)),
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

// One row per project, titles clickable, columns lined up on the widest title.
function projectRows(found: Project[]): Line[] {
  const width = Math.max(...found.map((p) => p.title.length));
  return found.map((p) =>
    line(
      text('  '),
      cmd(`open ${p.slug}`, p.title),
      text(`${' '.repeat(width - p.title.length + 2)}${p.languages.join(', ')}`),
    ),
  );
}

const projects: Command = {
  name: 'projects',
  summary: 'what Lars has built, --lang filters',
  run: async ({ api, args, signal }) => {
    const data = await api.fetchProjects(signal);
    if (data.length === 0) {
      return { lines: [line(text('No projects to show yet.'))] };
    }

    const language = languageFlag(args);
    if (language !== null) {
      const found = byLanguage(data, language);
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
        lines: [line(text(`projects in ${language}`)), blank(), ...projectRows(found)],
      };
    }

    return {
      lines: [
        line(text('click a project to open it, or filter with '), cmd('projects --lang c++')),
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
  run: async ({ api, args, signal }) => {
    const term = args.join(' ').trim();
    if (!term) {
      return {
        lines: [
          line(text('Give it something to look for, like '), cmd('find esp32'), text('.')),
        ],
      };
    }

    const [allProjects, allSkills, cvData] = await Promise.all([
      api.fetchProjects(signal),
      api.fetchSkills(signal),
      api.fetchCv(signal),
    ]);

    const foundProjects = matchProjects(allProjects, term);
    const foundSkills = matchSkills(allSkills, term);
    const foundCv = matchCv(cvData, term);

    const lines: Line[] = [];
    if (foundProjects.length > 0) {
      lines.push(line(text('projects')), ...projectRows(foundProjects));
    }
    if (foundSkills.length > 0) {
      if (lines.length > 0) {
        lines.push(blank());
      }
      lines.push(line(text('skills')), ...listSkills(foundSkills.map((s) => s.name)).map(
        (l) => line(text('  '), ...l.segments),
      ));
    }
    if (foundCv.length > 0) {
      if (lines.length > 0) {
        lines.push(blank());
      }
      lines.push(line(text('cv')), ...foundCv.map((hit) => line(text(`  ${hit}`))));
    }

    if (lines.length === 0) {
      return {
        lines: [
          line(text(`Nothing here matches "${term}".`)),
          line(text('Try '), cmd('skills'), text(' or '), cmd('projects'), text('.')),
        ],
      };
    }
    return { lines };
  },
};

const open: Command = {
  name: 'open',
  summary: 'open one project',
  hidden: true,
  run: async ({ api, actions, args, signal }) => {
    const slug = args[0];
    if (!slug) {
      return { lines: [line(text('Which one? Try '), cmd('projects'), text('.'))] };
    }
    const data = await api.fetchProjects(signal);
    const project = data.find((p) => p.slug === slug);
    if (!project) {
      return {
        lines: [line(text(`No project called "${slug}". Try `), cmd('projects'), text('.'))],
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
    return { lines: listSkills(data.map((s) => s.name)) };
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
          line(text(`  ${job.startYear}-${job.endYear}  ${job.title}, ${job.company}`)),
        ),
        blank(),
        ...data.education.map((school) =>
          line(text(`  ${school.startYear}-${school.endYear}  ${school.degree}, ${school.school}`)),
        ),
        blank(),
        line(link('download the pdf', CV_PDF)),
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

const map: Command = {
  name: 'map',
  summary: 'the skills and projects map',
  run: ({ actions }) => {
    actions.setWorkspace(2);
    return { lines: [line(text('Switched to workspace 2.'))] };
  },
};

const clear: Command = {
  name: 'clear',
  summary: 'empty the screen',
  run: () => ({ lines: [], clear: true }),
};

const ls: Command = {
  name: 'ls',
  summary: 'list projects',
  hidden: true,
  run: (ctx: CommandContext) => projects.run(ctx),
};

const grep: Command = {
  name: 'grep',
  summary: 'search everything',
  hidden: true,
  run: (ctx: CommandContext) => find.run(ctx),
};

const cat: Command = {
  name: 'cat',
  summary: 'print about or cv',
  hidden: true,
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

const neofetch: Command = {
  name: 'neofetch',
  summary: 'the site, in the usual format',
  hidden: true,
  run: () => {
    const facts = [
      'lars@portfolio',
      '--------------',
      'wm       fake, hand rolled',
      'ui       react, typescript, tailwind',
      'api      c++23, crow, libpqxx',
      'db       postgres 16',
      'host     raspberry pi, docker',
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
  help,
  about,
  projects,
  find,
  skills,
  cv,
  contact,
  map,
  clear,
  open,
  ls,
  grep,
  cat,
  neofetch,
};

// help prints in this order, not the object's
const ORDER: readonly string[] = [
  'help',
  'about',
  'projects',
  'find',
  'skills',
  'cv',
  'contact',
  'map',
  'clear',
];

export const WELCOME: Line[] = [
  line(text('lars tokkie - portfolio terminal')),
  line(text('type '), cmd('help'), text(' or click it. every command here is clickable.')),
];
