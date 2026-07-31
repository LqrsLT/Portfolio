import { describe, expect, it } from 'vitest';
import type { Project } from '../api/types';
import { buildGraph, layout, techId } from './graph';

function project(slug: string, title: string, languages: string[]): Project {
  return {
    slug,
    title,
    startYear: 2026,
    endYear: null,
    shortDescription: 's',
    longDescription: 'l',
    imagePath: '',
    altImage: '',
    languages,
    links: [],
  };
}

const PROJECTS: Project[] = [
  project('esread', 'ESRead', ['C++', 'ESP-IDF', 'LVGL']),
  project('escam', 'ESCam', ['C++', 'ESP-IDF', 'ESP-NOW']),
  project('worldmap', 'WorldMap', ['Python']),
];

const BOX = { w: 800, h: 600 };

describe('techId', () => {
  it('keeps plus signs apart from the letters around them', () => {
    expect(techId('C++')).toBe('cpp');
  });

  it('slugifies punctuation and case', () => {
    expect(techId('Bash/Shell')).toBe('bash-shell');
    expect(techId('ESP-IDF')).toBe('esp-idf');
    expect(techId('gRPC')).toBe('grpc');
  });
});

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
