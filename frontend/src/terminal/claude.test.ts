import { describe, expect, it, vi } from 'vitest';
import type { Project } from '../api/types';
import { reply, runClaude, topicOf } from './claude';
import type { RunDeps } from './run';
import type { Line } from './types';

const PROJECT: Project = {
  slug: 'esread',
  kind: 'project',
  company: null,
  title: 'ESRead',
  startYear: 2026,
  endYear: null,
  shortDescription: 'short',
  longDescription: 'long',
  skills: [],
  links: [],
};

function deps(): RunDeps {
  return {
    api: {
      fetchAbout: vi.fn(async () => ({ intro: 'Hi.', email: 'a@b.c' })),
      fetchSkills: vi.fn(async () => []),
      fetchProjects: vi.fn(async () => [PROJECT]),
      fetchCv: vi.fn(),
      fetchHost: vi.fn(),
    },
    actions: {
      openProject: vi.fn(),
      openAdmin: vi.fn(),
      barrelRoll: vi.fn(),
    },
  };
}

const flatten = (lines: Line[] | undefined) =>
  (lines ?? []).map((l) => l.segments.map((s) => s.text).join('')).join('\n');

const runs = (lines: Line[]) =>
  lines
    .flatMap((l) => l.segments)
    .flatMap((s) => (s.kind === 'command' ? [s.run] : []));

describe('topicOf', () => {
  it('picks the longest word that carries a topic', () => {
    expect(topicOf('what does the volumetric display do')).toBe('volumetric');
    expect(topicOf('tell me about c++')).toBe('c++');
  });

  it('has nothing for filler', () => {
    expect(topicOf('what can you do')).toBeNull();
  });
});

describe('reply', () => {
  it('points a known topic at its command', () => {
    expect(runs(reply('are you hiring?'))).toContain('contact');
    expect(runs(reply('show me the projects'))).toContain('projects');
  });

  it('does not mistake a question naming Lars for one about him', () => {
    expect(runs(reply('what does lars do with esp32'))).toContain('find esp32');
  });

  it('hands anything else to find', () => {
    expect(runs(reply('does he know about esp32 matter'))).toContain(
      'find matter',
    );
  });
});

describe('runClaude', () => {
  it('runs a real command as a tool call', async () => {
    const result = await runClaude('about', deps());
    expect(result?.call).toBe('about');
    expect(flatten(result?.lines)).toBe('Hi.');
  });

  it('answers slash commands itself', async () => {
    expect(flatten((await runClaude('/cost', deps()))?.lines)).toContain(
      '$0.00',
    );
    expect(flatten((await runClaude('/model', deps()))?.lines)).toContain(
      'Raspberry Pi 5',
    );
    expect((await runClaude('/clear', deps()))?.clear).toBe(true);
    expect(flatten((await runClaude('/nope', deps()))?.lines)).toContain(
      'Unknown slash command',
    );
  });

  it('goes back to the shell on exit', async () => {
    expect((await runClaude('exit', deps()))?.mode).toBe('shell');
    expect((await runClaude('/exit', deps()))?.mode).toBe('shell');
  });

  it('gives free text a canned reply, not a tool call', async () => {
    const result = await runClaude('are you a real model?', deps());
    expect(result?.call).toBeUndefined();
    expect(runs(result?.lines ?? [])).toContain('/model');
  });

  it('reads a question that starts with a command word as a question', async () => {
    const result = await runClaude('help me with the projects', deps());
    expect(result?.call).toBeUndefined();
    expect(runs(result?.lines ?? [])).toContain('projects');
  });

  it('ignores an empty prompt', async () => {
    expect(await runClaude('  ', deps())).toBeNull();
  });
});
