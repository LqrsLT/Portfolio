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
    title: 'Software Developer',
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
};

const HOST: Host = {
  model: 'Raspberry Pi 5 Model B Rev 1.0',
  kernel: '6.18',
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
      openAdmin: vi.fn(),
      stunt: vi.fn(),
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

  // args are lowercased for lookups, prose after the command must survive intact
  it('keeps the case and spacing of everything after the command', () => {
    expect(parse('find Hi There, Everyone')).toMatchObject({
      name: 'find',
      rest: 'Hi There, Everyone',
    });
  });

  it('has no rest when the command stands alone', () => {
    expect(parse('help')).toMatchObject({ name: 'help', rest: '' });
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
    expect(resolve('frobnicate')).toBeUndefined();
  });

  it('does not resolve what every object has', () => {
    expect(resolve('constructor')).toBeUndefined();
    expect(resolve('tostring')).toBeUndefined();
  });
});

describe('runInput', () => {
  it('returns null for empty input', async () => {
    expect(await runInput('', deps())).toBeNull();
  });

  it('nudges toward help on unknown input', async () => {
    const result = await runInput('frobnicate now', deps());
    expect(flatten(result)).toContain('I do not know "frobnicate"');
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
      'host',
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

  it('prints each paragraph of the intro on its own, a blank line between', async () => {
    const d = deps({
      fetchAbout: vi.fn(async () => ({
        ...ABOUT,
        intro: 'First paragraph.\n\nSecond paragraph.',
      })),
    });
    expect(flatten(await runInput('about', d))).toBe(
      'First paragraph.\n\nSecond paragraph.',
    );
  });

  it('spaces the cv profile and a job description into paragraphs', async () => {
    const d = deps({
      fetchCv: vi.fn(async () => ({
        ...CV,
        profile: 'Profile one.\n\nProfile two.',
        experience: CV.experience.map((job) => ({
          ...job,
          description: 'Job one.\n\nJob two.',
        })),
      })),
    });
    const lines = (await runInput('cv', d))?.lines ?? [];
    const texts = lines.map((l) => l.segments.map((s) => s.text).join(''));
    const profile = texts.findIndex((t) => t.trim() === 'Profile one.');
    expect(texts.slice(profile, profile + 3).map((t) => t.trim())).toEqual([
      'Profile one.',
      '',
      'Profile two.',
    ]);
    const job = texts.findIndex((t) => t.trim() === 'Job one.');
    expect(texts.slice(job, job + 3).map((t) => t.trim())).toEqual([
      'Job one.',
      '',
      'Job two.',
    ]);
    // a wrapped paragraph still hangs in the job's column
    expect(lines[job].indent).toBe(lines[job + 2].indent);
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

  it('takes in the job behind a skill only used at work', async () => {
    const out = flatten(await runInput('projects --lang java', deps()));
    expect(out).toContain('Software Developer');
    expect(flatten(await runInput('projects', deps()))).not.toContain(
      'Software Developer',
    );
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

  it('prints the skills that have a project behind them', async () => {
    const out = flatten(await runInput('skills', deps()));
    expect(out).toContain('C++');
    for (const name of ['React', 'TypeScript', 'Docker', 'Linux']) {
      expect(out).not.toContain(name);
    }
  });

  it('does not find a skill with no project behind it', async () => {
    const out = flatten(await runInput('find docker', deps()));
    expect(out).toContain('Nothing here matches "docker"');
  });

  it('prints the cv, offering the pdf only when the build found one', async () => {
    const result = await runInput('cv', deps());
    expect(flatten(result)).toContain('Developer, Somewhere');
    expect(flatten(result)).toContain('- a bullet');
    const offered = segments(result).some(
      (segment) => 'href' in segment && segment.href === '/cv.pdf',
    );
    expect(offered).toBe(CV_PDF_AVAILABLE);
  });

  it('lays the cv out in sections that wrap in their own column', async () => {
    const lines = (await runInput('cv', deps()))?.lines ?? [];
    const headings = lines
      .filter((l) => l.muted)
      .map((l) => l.segments[0].text);
    expect(headings).toEqual(['about', 'experience', 'education']);

    const job = lines.find((l) => l.segments[0]?.text.includes('Somewhere'));
    // "  2024-2026  " is where the title starts, and where it wraps to
    expect(job?.indent).toBe(13);
    expect(job?.segments[0].text.indexOf('Developer')).toBe(13);
    const bullet = lines.find((l) => l.segments[0]?.text.includes('a bullet'));
    expect(bullet?.indent).toBe(15);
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

describe('the whole input', () => {
  it('does not run a command that takes nothing with words after it', async () => {
    const d = deps();
    const result = await runInput('about lars please', d);
    expect(d.api.fetchAbout).not.toHaveBeenCalled();
    expect(flatten(result)).toContain('I do not know "about lars please"');
    expect(segments(result)).toContainEqual({
      kind: 'command',
      text: 'about',
      run: 'about',
    });
  });

  it('offers the next word too when that is a command', async () => {
    const offered = segments(await runInput('hello help', deps()))
      .filter((s) => s.kind === 'command')
      .map((s) => s.run);
    expect(offered).toEqual(['hello', 'help']);
  });

  it('still hands arguments to the commands that take them', async () => {
    expect(flatten(await runInput('projects --lang cpp', deps()))).toContain(
      'ESRead',
    );
    expect(flatten(await runInput('sudo make me a sandwich', deps()))).toBe(
      'Okay.',
    );
  });
});

describe('hints and links', () => {
  it('offers the command a typo was close to, arguments kept', async () => {
    expect(
      segments(await runInput('projetcs --lang cpp', deps())),
    ).toContainEqual({
      kind: 'command',
      text: 'projects --lang cpp',
      run: 'projects --lang cpp',
    });
  });

  it('does not give a hidden command away as a suggestion', async () => {
    const out = flatten(await runInput('cluade', deps()));
    expect(out).not.toContain('claude');
  });

  it('makes every skill with a project a filter', async () => {
    expect(segments(await runInput('skills', deps()))).toContainEqual({
      kind: 'command',
      text: 'C++',
      run: 'projects --lang cpp',
    });
  });
});

describe('the easter eggs', () => {
  it('are left out of help', async () => {
    const out = flatten(await runInput('help', deps()));
    for (const egg of ['claude', 'sudo', 'cowsay', 'xyzzy']) {
      expect(out).not.toMatch(new RegExp(`^${egg}\\b`, 'm'));
    }
  });

  it('turns the terminal into claude code', async () => {
    expect((await runInput('claude', deps()))?.mode).toBe('claude');
  });

  it('knows xkcd 149', async () => {
    expect(flatten(await runInput('sudo make me a sandwich', deps()))).toBe(
      'Okay.',
    );
    expect(flatten(await runInput('make me a sandwich', deps()))).toContain(
      'Make it yourself',
    );
    expect(flatten(await runInput('sudo ls', deps()))).toContain(
      'not in the sudoers file',
    );
  });

  it('does a barrel roll or a flip on request only', async () => {
    const d = deps();
    await runInput('do the dishes', d);
    expect(d.actions.stunt).not.toHaveBeenCalled();
    await runInput('do a Barrel  roll', d);
    expect(d.actions.stunt).toHaveBeenLastCalledWith('barrel-roll');
    expect(flatten(await runInput('do a flip', d))).toBe('Hup.');
    expect(d.actions.stunt).toHaveBeenLastCalledWith('flip');
  });

  it('pings the api and counts the replies', async () => {
    const d = deps();
    const out = flatten(await runInput('ping', d));
    expect(d.api.fetchHost).toHaveBeenCalledTimes(3);
    expect(out).toContain('3 sent, 3 received');
  });

  it('counts a ping that fails as lost', async () => {
    const out = flatten(
      await runInput(
        'ping',
        deps({
          fetchHost: vi.fn(async () => {
            throw new Error('down');
          }),
        }),
      ),
    );
    expect(out).toContain('3 sent, 0 received');
  });
});
