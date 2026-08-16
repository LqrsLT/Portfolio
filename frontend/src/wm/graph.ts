import type { Project } from '../api/types';
import type { Point, Size } from './types';

// a job is still a project row, it just says so on the map
export type NodeKind = 'project' | 'work' | 'tech';

export interface GraphNode {
  id: string;
  kind: NodeKind;
  label: string;
  // the project slug, or the tech's own id, for callers that act on a selection
  ref: string;
}

export interface GraphEdge {
  from: string;
  to: string;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export function buildGraph(projects: Project[]): Graph {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const seenTech = new Set<string>();

  for (const project of projects) {
    const from = `project:${project.slug}`;
    nodes.push({
      id: from,
      kind: project.kind === 'work' ? 'work' : 'project',
      label:
        project.kind === 'work' && project.company
          ? `${project.title}, ${project.company}`
          : project.title,
      ref: project.slug,
    });

    for (const skill of project.skills) {
      const to = `tech:${skill.slug}`;
      if (!seenTech.has(skill.slug)) {
        seenTech.add(skill.slug);
        nodes.push({
          id: to,
          kind: 'tech',
          label: skill.name,
          ref: skill.slug,
        });
      }
      edges.push({ from, to });
    }
  }

  return { nodes, edges };
}

const ITERATIONS = 300;
const REPULSION = 6000;
const SPRING = 0.05;
const SPRING_LENGTH = 90;
const DAMPING = 0.82;
// a weak pull to the middle, so the box is where the graph wants to be rather
// than a wall it gets clamped against
const CENTRING = 0.01;
const PADDING = 48;
const GOLDEN_ANGLE = 2.399963;

// Spring relaxation, run to a settled position and then stopped. Deterministic:
// the same graph in the same box always lands the same way, so a test can pin it.
export function layout(graph: Graph, size: Size): Map<string, Point> {
  const count = graph.nodes.length;
  const positions = new Map<string, Point>();
  if (count === 0) {
    return positions;
  }

  const index = new Map<string, number>();
  const xs = new Float64Array(count);
  const ys = new Float64Array(count);
  const vx = new Float64Array(count);
  const vy = new Float64Array(count);

  // a spiral rather than a circle, so symmetric forces do not cancel out
  const centreX = size.w / 2;
  const centreY = size.h / 2;
  const spread = Math.min(size.w, size.h) / 3;
  graph.nodes.forEach((node, i) => {
    index.set(node.id, i);
    const radius = spread * Math.sqrt((i + 1) / count);
    xs[i] = centreX + radius * Math.cos(i * GOLDEN_ANGLE);
    ys[i] = centreY + radius * Math.sin(i * GOLDEN_ANGLE);
  });

  const pairs = graph.edges
    .map((e) => [index.get(e.from), index.get(e.to)])
    .filter(
      (p): p is [number, number] => p[0] !== undefined && p[1] !== undefined,
    );

  const maxX = Math.max(PADDING, size.w - PADDING);
  const maxY = Math.max(PADDING, size.h - PADDING);

  for (let step = 0; step < ITERATIONS; step += 1) {
    const fx = new Float64Array(count);
    const fy = new Float64Array(count);

    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        const dx = xs[i] - xs[j];
        const dy = ys[i] - ys[j];
        const distance = Math.max(Math.hypot(dx, dy), 1);
        const push = REPULSION / (distance * distance);
        fx[i] += (dx / distance) * push;
        fy[i] += (dy / distance) * push;
        fx[j] -= (dx / distance) * push;
        fy[j] -= (dy / distance) * push;
      }
    }

    for (const [a, b] of pairs) {
      const dx = xs[b] - xs[a];
      const dy = ys[b] - ys[a];
      const distance = Math.max(Math.hypot(dx, dy), 1);
      const pull = SPRING * (distance - SPRING_LENGTH);
      fx[a] += (dx / distance) * pull;
      fy[a] += (dy / distance) * pull;
      fx[b] -= (dx / distance) * pull;
      fy[b] -= (dy / distance) * pull;
    }

    for (let i = 0; i < count; i += 1) {
      fx[i] += (centreX - xs[i]) * CENTRING;
      fy[i] += (centreY - ys[i]) * CENTRING;
    }

    for (let i = 0; i < count; i += 1) {
      vx[i] = (vx[i] + fx[i]) * DAMPING;
      vy[i] = (vy[i] + fy[i]) * DAMPING;
      xs[i] = Math.min(Math.max(xs[i] + vx[i], PADDING), maxX);
      ys[i] = Math.min(Math.max(ys[i] + vy[i], PADDING), maxY);
    }
  }

  graph.nodes.forEach((node, i) => {
    positions.set(node.id, { x: xs[i], y: ys[i] });
  });
  return positions;
}
