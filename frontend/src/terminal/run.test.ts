import { describe, expect, it, vi } from 'vitest';
import type { About, Cv, Host, Project, Skill } from '../api/types';
import { CV_PDF_AVAILABLE } from '../assets';
import { parse, resolve, runInput, type RunDeps } from './run';
import type { CommandResult, Segment } from './types';

const ABOUT: About = { intro: 'Hi, I am Lars.', email: 'lars@example.com' };

const SKILLS: Skill[] = [
  { slug: 'cpp', name: 'C++', kind: 'language', projectCount: 1 },
  { slug: 'react', name: 'React', kind: 'tool', projectCount: 0 },
  { slug: 'typescript', name: 'TypeScript', kind: 'language', projectCount: 0 },
  { slug: 'docker', name: 'Docker', kind: 'tool', projectCount: 0 },
  { slug: 'linux', name: 'Linux', kind: 'tool', projectCount: 0 },
];

const PROJECTS: Project[] = [
  {
    slug: 'esread',
    kind: 'project',
    company: null,
    title: 'ESRead',
    startYear: 2026,
    endYear: null,
    shortDescription: 'short',
    longDescription: 'long',
    skills: [{ slug: 'cpp', name: 'C++', kind: 'language' }],
    links: [],
  },
  {
    slug: 'stringart',
    kind: 'project',
    company: null,
    title: 'StringArt',
    startYear: 2024,
    endYear: 2024,
    shortDescription: 'short',
    longDescription: 'long',
    skills: [{ slug: 'python', name: 'Python', kind: 'language' }],
    links: [],
  },
  {
    slug: 'digitect',
    kind: 'work',
    company: 'Digitect',
    title: 'Software Developer Intern',
    startYear: 2024,
    endYear: null,
    shortDescription: 'short',
    longDescription: 'long',
    skills: [{ slug: 'java', name: 'Java', kind: 'language' }],
    links: [],
  },
];

const CV: Cv = {
  contact: {
    email: 'lars@example.com',
    location: 'Utrecht',
    languages: ['Dutch'],
  },
  profile: 'Embedded and web.',
  experience: [
    {
      slug: 'somewhere',
      title: 'Developer',
      company: 'Somewhere',
      startYear: 2024,
      endYear: 2026,
      description: 'built things',
      bullets: ['a bullet'],
    },
  ],
  education: [
    {
      degree: 'HBO ICT',
      school: 'Hogeschool Utrecht',
      startYear: 2023,
      endYear: 2027,
    },
  ],
  expertise: ['C++'],
  references: [],
};

const HOST: Host = {
  model: 'Raspberry Pi 5 Model B Rev 1.0',
  kernel: '6.6.31',
  uptimeSeconds: 90000,
  load: [0.14, 0.09, 0.08],
  cpuCelsius: 47.25,
};

function deps(
  overrides: Partial<RunDeps['api']> = {},
  actionOverrides: Partial<RunDeps['actions']> = {},
): RunDeps {
  return {
    api: {
      fetchAbout: vi.fn(async () => ABOUT),
      fetchSkills: vi.fn(async () => SKILLS),
      fetchProjects: vi.fn(async () => PROJECTS),
      fetchCv: vi.fn(async () => CV),
      fetchHost: vi.fn(async () => HOST),
      ...overrides,
    },
    actions: {
      openProject: vi.fn(),
      setWorkspace: vi.fn(),
      sendMessage: vi.fn(() => true),
      presence: vi.fn(() => null),
      openAdmin: vi.fn(),
      ...actionOverrides,
    },
  };
}

function flatten(result: CommandResult | null): string {
  return (result?.lines ?? [])
    .map((l) => l.segments.map((s) => s.text).join(''))
    .join('\n');
}

function segments(result: CommandResult | null): Segment[] {
  return (result?.lines ?? []).flatMap((l) => l.segments);
}

describe('parse', () => {
  it('splits a name and its arguments', () => {
    expect(parse('  OPEN   esread ')).toEqual({
      name: 'open',
      args: ['esread'],
      rest: 'esread',
    });
  });

  // args are lowercased for lookups, a message is prose and must survive intact
  it('keeps the case and spacing of everything after the command', () => {
    expect(parse('send Hi There, Everyone')).toMatchObject({
      name: 'send',
      rest: 'Hi There, Everyone',
    });
  });

  it('has no rest when the command stands alone', () => {
    expect(parse('who')).toMatchObject({ name: 'who', rest: '' });
  });

  it('returns null for empty input', () => {
    expect(parse('   ')).toBeNull();
  });
});

describe('resolve', () => {
  it('finds the primary commands', () => {
    for (const name of [
      'help',
      'about',
      'projects',
      'skills',
      'cv',
      'contact',
      'map',
      'clear',
    ]) {
      expect(resolve(name), name).toBeDefined();
    }
  });

  it('finds the hidden unix forms', () => {
    for (const name of ['ls', 'cat', 'neofetch', 'open']) {
      expect(resolve(name), name).toBeDefined();
    }
  });

  it('does not resolve an unknown name', () => {
    expect(resolve('sudo')).toBeUndefined();
  });
});

describe('runInput', () => {
  it('returns null for empty input', async () => {
    expect(await runInput('', deps())).toBeNull();
  });

  it('nudges toward help on unknown input', async () => {
    const result = await runInput('sudo rm', deps());
    expect(flatten(result)).toContain('I do not know "sudo"');
    expect(segments(result)).toContainEqual({
      kind: 'command',
      text: 'help',
      run: 'help',
    });
  });

  it('lists every command in help, unix forms included', async () => {
    const offered = segments(await runInput('help', deps()))
      .filter((s) => s.kind === 'command')
      .map((s) => s.text);
    expect(offered).toEqual([
      'help',
      'about',
      'projects',
      'find',
      'skills',
      'cv',
      'contact',
      'map',
      'host',
      'send',
      'who',
      'clear',
      'open',
      'ls',
      'grep',
      'cat',
      'neofetch',
    ]);
  });

  it('prints the intro from the api', async () => {
    expect(flatten(await runInput('about', deps()))).toContain(
      'Hi, I am Lars.',
    );
  });

  it('lists projects with a clickable open command each', async () => {
    const result = await runInput('projects', deps());
    expect(segments(result)).toContainEqual({
      kind: 'command',
      text: 'ESRead',
      run: 'open esread',
    });
    expect(flatten(result)).toContain('2024');
  });

  it('opens a project through the actions', async () => {
    const d = deps();
    const out = flatten(await runInput('open esread', d));
    expect(d.actions.openProject).toHaveBeenCalledWith('esread');
    expect(out).toContain('Opened ESRead.');
  });

  it('refuses an unknown slug without opening anything', async () => {
    const d = deps();
    const out = flatten(await runInput('open nope', d));
    expect(d.actions.openProject).not.toHaveBeenCalled();
    expect(out).toContain('No project called "nope"');
  });

  it('filters projects by language', async () => {
    const out = flatten(await runInput('projects --lang python', deps()));
    expect(out).toContain('StringArt');
    expect(out).not.toContain('ESRead');
  });

  it('takes cpp as a name for c++', async () => {
    const out = flatten(await runInput('projects --lang cpp', deps()));
    expect(out).toContain('ESRead');
    expect(out).not.toContain('StringArt');
  });

  it('says so when no project uses a language', async () => {
    const out = flatten(await runInput('projects --lang cobol', deps()));
    expect(out).toContain('Nothing written in "cobol"');
  });

  it('finds a term across projects, skills and the cv', async () => {
    const result = await runInput('find c++', deps());
    const out = flatten(result);
    expect(out).toContain('projects');
    expect(out).toContain('skills');
    expect(out).toContain('cv');
    // a found project is still one click from being open
    expect(segments(result)).toContainEqual({
      kind: 'command',
      text: 'ESRead',
      run: 'open esread',
    });
  });

  it('leaves out the sections that match nothing', async () => {
    const out = flatten(await runInput('find hogeschool', deps()));
    expect(out).toContain('cv');
    expect(out).not.toContain('projects');
    expect(out).not.toContain('skills');
  });

  it('reports a term that matches nothing', async () => {
    const out = flatten(await runInput('find zzzz', deps()));
    expect(out).toContain('Nothing here matches "zzzz"');
  });

  it('asks for a term when find gets none', async () => {
    expect(flatten(await runInput('find', deps()))).toContain(
      'Give it something to look for',
    );
  });

  it('aliases grep to find', async () => {
    expect(flatten(await runInput('grep python', deps()))).toContain(
      'StringArt',
    );
  });

  it('prints every skill', async () => {
    const out = flatten(await runInput('skills', deps()));
    for (const skill of SKILLS) {
      expect(out).toContain(skill.name);
    }
  });

  it('prints the cv, offering the pdf only when the build found one', async () => {
    const result = await runInput('cv', deps());
    expect(flatten(result)).toContain('Developer, Somewhere');
    const offered = segments(result).some(
      (segment) => 'href' in segment && segment.href === '/cv.pdf',
    );
    expect(offered).toBe(CV_PDF_AVAILABLE);
  });

  it('prints contact details as links', async () => {
    const result = await runInput('contact', deps());
    expect(segments(result)).toContainEqual({
      kind: 'link',
      text: 'lars@example.com',
      href: 'mailto:lars@example.com',
    });
  });

  it('opens the admin window and does not advertise itself', async () => {
    const d = deps();
    await runInput('admin', d);
    expect(d.actions.openAdmin).toHaveBeenCalled();

    // help is the site's own list, and admin is not part of the site
    expect(flatten(await runInput('help', deps()))).not.toContain('admin');
  });

  it('switches to workspace 2 on map', async () => {
    const d = deps();
    await runInput('map', d);
    expect(d.actions.setWorkspace).toHaveBeenCalledWith(2);
  });

  it('prints the machine the site runs on', async () => {
    const out = flatten(await runInput('host', deps()));
    expect(out).toContain('Raspberry Pi 5 Model B Rev 1.0');
    expect(out).toContain('1 day, 1:00');
    expect(out).toContain('0.14 0.09 0.08');
    expect(out).toContain('47.3 C');
  });

  it('reports a failure to read the machine', async () => {
    const out = flatten(
      await runInput(
        'host',
        deps({
          fetchHost: vi.fn(async () => {
            throw new Error('Could not load this right now.');
          }),
        }),
      ),
    );
    expect(out).toContain('Could not load this right now.');
  });

  it('sends a message with its case and spacing intact', async () => {
    const d = deps();
    const out = await runInput('send Hi There, Everyone', d);

    expect(d.actions.sendMessage).toHaveBeenCalledWith('Hi There, Everyone');
    // the echo arrives back over the socket, so the command itself says nothing
    expect(out?.lines).toHaveLength(0);
  });

  it('asks what to say when send has nothing after it', async () => {
    const d = deps();
    expect(flatten(await runInput('send', d))).toContain('Say what?');
    expect(d.actions.sendMessage).not.toHaveBeenCalled();
  });

  it('says so when the room cannot be reached', async () => {
    const d = deps({}, { sendMessage: vi.fn(() => false) });
    expect(flatten(await runInput('send hello', d))).toContain(
      'Not connected to the room',
    );
  });

  it('reports an empty room and a busy one', async () => {
    expect(
      flatten(await runInput('who', deps({}, { presence: () => 1 }))),
    ).toContain('Just you so far.');

    expect(
      flatten(await runInput('who', deps({}, { presence: () => 4 }))),
    ).toContain('4 connected, you included.');
  });

  it('reports not being connected to the room', async () => {
    expect(
      flatten(await runInput('who', deps({}, { presence: () => null }))),
    ).toContain('Not connected to the room');
  });

  it('clears the screen', async () => {
    const result = await runInput('clear', deps());
    expect(result?.clear).toBe(true);
    expect(result?.lines).toHaveLength(0);
  });

  it('aliases ls to projects and cat to about or cv', async () => {
    expect(flatten(await runInput('ls', deps()))).toContain('ESRead');
    expect(flatten(await runInput('ls projects', deps()))).toContain('ESRead');
    expect(flatten(await runInput('cat about', deps()))).toContain(
      'Hi, I am Lars.',
    );
    expect(flatten(await runInput('cat cv', deps()))).toContain(
      'Embedded and web.',
    );
    expect(flatten(await runInput('cat nonsense', deps()))).toContain(
      'Nothing here',
    );
  });

  it('prints the stack and the live numbers in neofetch', async () => {
    const out = flatten(await runInput('neofetch', deps()));
    expect(out).toContain('postgres 16');
    expect(out).toContain('1 day, 1:00');
    expect(out).toContain('47.3 C');
  });

  // an old backend with no /api/host must not take the card down with it
  it('falls back to the static line when neofetch cannot reach the machine', async () => {
    const out = flatten(
      await runInput(
        'neofetch',
        deps({
          fetchHost: vi.fn(async () => {
            throw new Error('Could not load this right now.');
          }),
        }),
      ),
    );
    expect(out).toContain('postgres 16');
    expect(out).toContain('raspberry pi, docker');
  });

  it('turns a failed fetch into a readable line', async () => {
    const d = deps({
      fetchAbout: vi.fn(async () => {
        throw new Error('Could not load this right now.');
      }),
    });
    expect(flatten(await runInput('about', d))).toContain(
      'Could not load this right now.',
    );
  });

  it('lets an abort through instead of printing it', async () => {
    const d = deps({
      fetchAbout: vi.fn(async () => {
        throw new DOMException('aborted', 'AbortError');
      }),
    });
    await expect(runInput('about', d)).rejects.toThrow('aborted');
  });
});
