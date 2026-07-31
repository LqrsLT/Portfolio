import type { Graph, GraphNode } from '../wm/graph';
import type { Point, Size } from '../wm/types';

export const ACCENT = '#22d3ee';
export const STROKE = '#e8e8ea';

const PROJECT_RADIUS = 6;
const TECH_RADIUS = 4;
const HIT_RADIUS = 14;
const LABEL_OFFSET = 10;

export interface RenderInput {
  graph: Graph;
  positions: Map<string, Point>;
  size: Size;
  selectedId: string | null;
}

export function nodeRadius(node: GraphNode): number {
  return node.kind === 'project' ? PROJECT_RADIUS : TECH_RADIUS;
}

// Which nodes an edge of the selection touches, so the renderer can light the
// selected node's neighbourhood and dim the rest.
export function neighbours(
  graph: Graph,
  selectedId: string | null,
): Set<string> {
  const set = new Set<string>();
  if (!selectedId) {
    return set;
  }
  set.add(selectedId);
  for (const edge of graph.edges) {
    if (edge.from === selectedId) {
      set.add(edge.to);
    }
    if (edge.to === selectedId) {
      set.add(edge.from);
    }
  }
  return set;
}

export function hitTest(
  input: Pick<RenderInput, 'graph' | 'positions'>,
  point: Point,
): GraphNode | null {
  let best: GraphNode | null = null;
  let bestDistance = HIT_RADIUS;

  for (const node of input.graph.nodes) {
    const position = input.positions.get(node.id);
    if (!position) {
      continue;
    }
    const distance = Math.hypot(position.x - point.x, position.y - point.y);
    if (distance <= bestDistance) {
      best = node;
      bestDistance = distance;
    }
  }

  return best;
}

export function draw(ctx: CanvasRenderingContext2D, input: RenderInput): void {
  const { graph, positions, size, selectedId } = input;
  const lit = neighbours(graph, selectedId);
  const dimming = lit.size > 0;

  ctx.clearRect(0, 0, size.w, size.h);
  ctx.lineWidth = 1;

  for (const edge of graph.edges) {
    const from = positions.get(edge.from);
    const to = positions.get(edge.to);
    if (!from || !to) {
      continue;
    }
    const active =
      dimming && (edge.from === selectedId || edge.to === selectedId);
    ctx.strokeStyle = active ? ACCENT : STROKE;
    ctx.globalAlpha = active ? 0.8 : dimming ? 0.08 : 0.2;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }

  ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
  ctx.textBaseline = 'middle';

  for (const node of graph.nodes) {
    const position = positions.get(node.id);
    if (!position) {
      continue;
    }
    const active = !dimming || lit.has(node.id);
    const selected = node.id === selectedId;
    const radius = nodeRadius(node);

    ctx.globalAlpha = active ? 1 : 0.15;
    ctx.strokeStyle = selected ? ACCENT : STROKE;
    ctx.fillStyle = selected ? ACCENT : STROKE;

    ctx.beginPath();
    ctx.arc(position.x, position.y, radius, 0, Math.PI * 2);
    // projects are filled discs, technologies are rings
    if (node.kind === 'project') {
      ctx.fill();
    } else {
      ctx.stroke();
    }

    ctx.globalAlpha = active ? 0.85 : 0.15;
    ctx.fillText(node.label, position.x + radius + LABEL_OFFSET, position.y);
  }

  ctx.globalAlpha = 1;
}
