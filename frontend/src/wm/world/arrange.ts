import type { Point, Rect, Size } from '../types';
import type { Peer } from './presence';

// Which side of a window something leaves through, or arrives at.
export type Edge = 'left' | 'right' | 'top' | 'bottom';

// How far off a straight throw a window can sit and still catch it. Wide enough
// to forgive a flick, narrow enough that two windows are rarely both in it.
const CONE = Math.PI / 3;

const OPPOSITE: Record<Edge, Edge> = {
  left: 'right',
  right: 'left',
  top: 'bottom',
  bottom: 'top',
};

export function entryEdge(exit: Edge): Edge {
  return OPPOSITE[exit];
}

// The dominant axis of the throw decides the side, so a slightly diagonal flick
// still reads as the direction it mostly went.
export function exitEdge(velocity: Point): Edge {
  if (Math.abs(velocity.x) >= Math.abs(velocity.y)) {
    return velocity.x >= 0 ? 'right' : 'left';
  }
  return velocity.y >= 0 ? 'bottom' : 'top';
}

// Where along an edge something crossed it, as a fraction of that edge. This is
// what survives the trip: the catcher puts it at the same fraction of its own.
export function edgeFraction(at: Point, size: Size, edge: Edge): number {
  const along =
    edge === 'left' || edge === 'right' ? at.y / size.h : at.x / size.w;
  return Math.min(Math.max(along, 0), 1);
}

function centre(rect: Rect): Point {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

export interface AimInput {
  // this window's own screen rect, only meaningful when the coordinates are real
  from: Rect;
  peers: Peer[];
  velocity: Point;
}

// The window a throw is heading at: the nearest inside a cone around it. Needs
// real screen coordinates, so callers gate this on the tier.
export function aim({ from, peers, velocity }: AimInput): Peer | null {
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed === 0) {
    return null;
  }

  const origin = centre(from);
  const dx = velocity.x / speed;
  const dy = velocity.y / speed;

  let best: Peer | null = null;
  let bestDistance = Infinity;

  for (const peer of peers) {
    const to = centre(peer.rect);
    const ax = to.x - origin.x;
    const ay = to.y - origin.y;
    const distance = Math.hypot(ax, ay);
    if (distance === 0) {
      continue;
    }
    // the dot product of two unit vectors is the cosine of the angle between them
    const alignment = (ax / distance) * dx + (ay / distance) * dy;
    if (alignment < Math.cos(CONE) || distance >= bestDistance) {
      continue;
    }
    best = peer;
    bestDistance = distance;
  }

  return best;
}

// Every window catches something, so the choice is only ever about order. Sorted
// by id, because a list that reshuffles under the pointer cannot be clicked.
export function catchers(peers: Peer[]): Peer[] {
  return [...peers].sort((a, b) => a.id.localeCompare(b.id));
}
