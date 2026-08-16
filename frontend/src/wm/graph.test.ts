import { describe, expect, it } from 'vitest';
import type { Project, ProjectSkill } from '../api/types';
import { buildGraph, layout } from './graph';

function skill(slug: string, name: string): ProjectSkill {
  return { slug, name, kind: 'tool' };
}

function project(
  slug: string,
  title: string,
  skills: ProjectSkill[],
  over: Partial<Project> = {},
): Project {
  return {
    slug,
    kind: 'project',
    company: null,
    title,
    startYear: 2026,
    endYear: null,
    shortDescription: 's',
    longDescription: 'l',
    skills,
    links: [],
    ...over,
  };
}

const CPP = skill('cpp', 'C++');
const ESP_IDF = skill('esp-idf', 'ESP-IDF');

const PROJECTS: Project[] = [
  project('esread', 'ESRead', [CPP, ESP_IDF, skill('lvgl', 'LVGL')]),
  project('escam', 'ESCam', [CPP, ESP_IDF, skill('esp-now', 'ESP-NOW')]),
  project('worldmap', 'WorldMap', [skill('python', 'Python')]),
];

const BOX = { w: 800, h: 600 };

describe('buildGraph', () => {
  it('makes one node per project and one per distinct technology', () => {
    const graph = buildGraph(PROJECTS);
    expect(graph.nodes.filter((n) => n.kind === 'project')).toHaveLength(3);
    expect(graph.nodes.filter((n) => n.kind === 'tech')).toHaveLength(5);
  });

  it('makes one edge per project-technology pair', () => {
    expect(buildGraph(PROJECTS).edges).toHaveLength(7);
  });

  it('shares a technology node between the projects that use it', () => {
    const graph = buildGraph(PROJECTS);
    const users = graph.edges.filter((e) => e.to === 'tech:cpp');
    expect(users.map((e) => e.from)).toEqual(['project:esread', 'project:escam']);
  });

  it('carries the label and the ref a selection acts on', () => {
    const graph = buildGraph(PROJECTS);
    expect(graph.nodes.find((n) => n.id === 'project:esread')).toEqual({
      id: 'project:esread',
      kind: 'project',
      label: 'ESRead',
      ref: 'esread',
    });
    expect(graph.nodes.find((n) => n.id === 'tech:cpp')?.label).toBe('C++');
  });

  it('handles an empty project list', () => {
    expect(buildGraph([])).toEqual({ nodes: [], edges: [] });
  });
});

describe('layout', () => {
  it('places every node', () => {
    const graph = buildGraph(PROJECTS);
    const positions = layout(graph, BOX);
    expect(positions.size).toBe(graph.nodes.length);
  });

  it('keeps every node inside the box', () => {
    const positions = layout(buildGraph(PROJECTS), BOX);
    for (const [id, p] of positions) {
      expect(p.x, id).toBeGreaterThanOrEqual(0);
      expect(p.x, id).toBeLessThanOrEqual(BOX.w);
      expect(p.y, id).toBeGreaterThanOrEqual(0);
      expect(p.y, id).toBeLessThanOrEqual(BOX.h);
    }
  });

  it('is deterministic', () => {
    const graph = buildGraph(PROJECTS);
    expect([...layout(graph, BOX)]).toEqual([...layout(graph, BOX)]);
  });

  it('pulls connected nodes closer than unconnected ones', () => {
    const positions = layout(buildGraph(PROJECTS), BOX);
    const esread = positions.get('project:esread')!;
    const lvgl = positions.get('tech:lvgl')!;
    const python = positions.get('tech:python')!;
    const connected = Math.hypot(esread.x - lvgl.x, esread.y - lvgl.y);
    const unconnected = Math.hypot(esread.x - python.x, esread.y - python.y);
    expect(connected).toBeLessThan(unconnected);
  });

  it('survives a box smaller than its own padding', () => {
    const positions = layout(buildGraph(PROJECTS), { w: 20, h: 20 });
    expect(positions.size).toBeGreaterThan(0);
    for (const p of positions.values()) {
      expect(Number.isFinite(p.x)).toBe(true);
      expect(Number.isFinite(p.y)).toBe(true);
    }
  });

  it('returns nothing for an empty graph', () => {
    expect(layout({ nodes: [], edges: [] }, BOX).size).toBe(0);
  });
});

describe('a job in the graph', () => {
  const WITH_WORK = [
    ...PROJECTS,
    project('digitect', 'Software Developer Intern', [skill('java', 'Java')], {
      kind: 'work',
      company: 'Digitect',
    }),
  ];

  it('is its own kind of node, named with the company', () => {
    const node = buildGraph(WITH_WORK).nodes.find(
      (n) => n.id === 'project:digitect',
    );
    expect(node?.kind).toBe('work');
    expect(node?.label).toBe('Software Developer Intern, Digitect');
  });

  it('joins to its skills like anything else does', () => {
    const graph = buildGraph(WITH_WORK);
    expect(graph.edges).toContainEqual({
      from: 'project:digitect',
      to: 'tech:java',
    });
  });
});
