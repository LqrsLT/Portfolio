import type { Project } from '../../frontend/src/api/types';
import { COMMANDS, ORDER } from '../../frontend/src/terminal/registry';
import {
  blank,
  cmd,
  line,
  link,
  text,
  type Command,
  type Line,
} from '../../frontend/src/terminal/types';
import { yearRange } from '../../frontend/src/windows/years';

// Commands that drive the window manager. There are no windows here, so they are
// replaced or dropped rather than left to print a lie about workspaces.
const DROPPED = ['map', 'admin'];

function detail(project: Project): Line[] {
  const years = yearRange(project.startYear, project.endYear);
  const heading = years ? `${project.title}  ${years}` : project.title;

  const lines: Line[] = [line(text(heading)), blank()];

  if (project.longDescription) {
    lines.push(line(text(project.longDescription)), blank());
  } else if (project.shortDescription) {
    lines.push(line(text(project.shortDescription)), blank());
  }

  if (project.skills.length > 0) {
    const names = project.skills.map((skill) => skill.name);
    lines.push(line(text(`built with  ${names.join(', ')}`)));
  }

  for (const entry of project.links) {
    lines.push(line(text(`${entry.label}  `), link(entry.url, entry.url)));
  }

  return lines;
}

// On the web this opens a window. Here the detail is the output.
const open: Command = {
  name: 'open',
  summary: 'one project in full',
  run: async ({ api, args, signal }) => {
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

    return { lines: detail(project) };
  },
};

export const SSH_COMMANDS: Record<string, Command> = { ...COMMANDS, open };
for (const name of DROPPED) {
  delete SSH_COMMANDS[name];
}

// The shared help lists every command and says to click them, so ssh prints its
// own. Filtering the shared order means a new command still lands here for free.
const help: Command = {
  name: 'help',
  summary: 'this list',
  run: () => {
    const listed = ORDER.filter((name) => name in SSH_COMMANDS).map(
      (name) => SSH_COMMANDS[name] as Command,
    );
    // exit is handled by the session, not the registry, but it still has to be
    // findable here or the only way out is a key nobody was told about.
    const rows: [string, string][] = [
      ...listed.map((c): [string, string] => [c.name, c.summary]),
      ['exit', 'leave, same as ctrl-c'],
    ];
    const width = Math.max(...rows.map(([name]) => name.length));
    return {
      lines: [
        line(text('type a command and press enter')),
        blank(),
        ...rows.map(([name, summary]) =>
          line(
            text('  '),
            cmd(name),
            text(`${' '.repeat(width - name.length + 2)}${summary}`),
          ),
        ),
      ],
    };
  },
};

SSH_COMMANDS.help = help;
