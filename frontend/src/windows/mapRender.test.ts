import { describe, expect, it } from 'vitest';
import type { Project } from '../api/types';
import { buildGraph, layout } from '../wm/graph';
import { hitTest, neighbours, nodeRadius } from './mapRender';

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

const GRAPH = buildGraph([
  project('esread', 'ESRead', ['C++', 'ESP-IDF']),
  project('escam', 'ESCam', ['C++']),
  project('worldmap', 'WorldMap', ['Python']),
]);

describe('neighbours', () => {
  it('is empty without a selection', () => {
    expect(neighbours(GRAPH, null).size).toBe(0);
  });

  it('lights a project and the technologies it uses', () => {
    expect([...neighbours(GRAPH, 'project:esread')].sort()).toEqual([
      'project:esread',
      'tech:cpp',
      'tech:esp-idf',
    ]);
  });

  it('lights a technology and every project proving it', () => {
    expect([...neighbours(GRAPH, 'tech:cpp')].sort()).toEqual([
      'project:escam',
      'project:esread',
      'tech:cpp',
    ]);
  });

  it('lights only itself for an unconnected id', () => {
    expect([...neighbours(GRAPH, 'tech:nothing')]).toEqual(['tech:nothing']);
  });
});

describe('nodeRadius', () => {
  it('draws projects larger than technologies', () => {
    const projectNode = GRAPH.nodes.find((n) => n.kind === 'project')!;
    const techNode = GRAPH.nodes.find((n) => n.kind === 'tech')!;
    expect(nodeRadius(projectNode)).toBeGreaterThan(nodeRadius(techNode));
  });
});

describe('hitTest', () => {
  const positions = layout(GRAPH, { w: 800, h: 600 });

  it('finds the node under the pointer', () => {
    const target = GRAPH.nodes[0];
    const at = positions.get(target.id)!;
    expect(hitTest({ graph: GRAPH, positions }, at)?.id).toBe(target.id);
  });

  it('finds nothing in empty space', () => {
    expect(
      hitTest({ graph: GRAPH, positions }, { x: -500, y: -500 }),
    ).toBeNull();
  });

  it('picks the nearer of two candidates', () => {
    const a = GRAPH.nodes[0];
    const at = positions.get(a.id)!;
    expect(
      hitTest({ graph: GRAPH, positions }, { x: at.x + 2, y: at.y })?.id,
    ).toBe(a.id);
  });
});
