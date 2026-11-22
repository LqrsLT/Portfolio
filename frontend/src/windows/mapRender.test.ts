import { describe, expect, it } from 'vitest';
import type { Project } from '../api/types';
import { buildGraph, layout } from '../wm/graph';
import {
  hitTest,
  labelOrder,
  neighbours,
  nodeRadius,
  placeLabel,
} from './mapRender';

const SLUGS: Record<string, string> = {
  'C++': 'cpp',
  'ESP-IDF': 'esp-idf',
  Python: 'python',
  Java: 'java',
};

function project(slug: string, title: string, skills: string[]): Project {
  return {
    slug,
    kind: 'project',
    company: null,
    title,
    startYear: 2026,
    endYear: null,
    shortDescription: 's',
    longDescription: 'l',
    skills: skills.map((name) => ({
      slug: SLUGS[name],
      name,
      kind: 'tool' as const,
    })),
    links: [],
  };
}

function job(
  slug: string,
  title: string,
  company: string,
  skills: string[],
): Project {
  return { ...project(slug, title, skills), kind: 'work', company };
}

const GRAPH = buildGraph([
  project('esread', 'ESRead', ['C++', 'ESP-IDF']),
  project('escam', 'ESCam', ['C++']),
  project('worldmap', 'WorldMap', ['Python']),
]);

// A job is a project row, so the renderer has to treat it like one. This layer
// is where that broke: the graph knew about 'work' and the renderer did not.
const WORK_GRAPH = buildGraph([
  project('esread', 'ESRead', ['C++']),
  job('digitect', 'Software Engineer', 'Digitect', ['Java']),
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

  it('gives a job the same radius as a project', () => {
    const workNode = WORK_GRAPH.nodes.find((n) => n.kind === 'work')!;
    const projectNode = WORK_GRAPH.nodes.find((n) => n.kind === 'project')!;
    expect(nodeRadius(workNode)).toBe(nodeRadius(projectNode));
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

describe('placeLabel', () => {
  const SIZE = { w: 400, h: 300 };

  it('puts the label right of the node', () => {
    const box = placeLabel({ x: 100, y: 150 }, 6, 40, SIZE, []);
    expect(box?.x).toBeGreaterThan(100);
  });

  it('flips the label left when it would run off the right edge', () => {
    const box = placeLabel({ x: 380, y: 150 }, 6, 60, SIZE, []);
    expect(box).not.toBeNull();
    expect(box!.x + box!.w).toBeLessThanOrEqual(SIZE.w);
  });

  it('drops a label that has nowhere to go', () => {
    expect(placeLabel({ x: 200, y: 150 }, 6, 900, SIZE, [])).toBeNull();
  });

  it('drops a label that would land on one already placed', () => {
    const first = placeLabel({ x: 100, y: 150 }, 6, 40, SIZE, [])!;
    expect(placeLabel({ x: 102, y: 152 }, 6, 40, SIZE, [first])).toBeNull();
  });

  it('keeps a label that clears the ones already placed', () => {
    const first = placeLabel({ x: 100, y: 150 }, 6, 40, SIZE, [])!;
    expect(placeLabel({ x: 100, y: 250 }, 6, 40, SIZE, [first])).not.toBeNull();
  });
});

describe('labelOrder', () => {
  it('gives the lit neighbourhood the first claim on space', () => {
    const lit = neighbours(GRAPH, 'tech:cpp');
    const order = labelOrder(GRAPH, lit, true);
    expect(lit.has(order[0].id)).toBe(true);
  });

  it('puts projects before technologies when nothing is selected', () => {
    const order = labelOrder(GRAPH, new Set(), false);
    expect(order[0].kind).toBe('project');
    expect(order[order.length - 1].kind).toBe('tech');
  });

  it('ranks a job with the projects, not behind the technologies', () => {
    const order = labelOrder(WORK_GRAPH, new Set(), false);
    const work = order.findIndex((n) => n.kind === 'work');
    const firstTech = order.findIndex((n) => n.kind === 'tech');
    expect(work).toBeLessThan(firstTech);
  });
});
