import type { Position } from "geojson";
import { orient2d } from "robust-predicates";
import type { Face } from "./faces.js";

// Positive for a counterclockwise turn in GeoJSON's y-up coordinates.
export function turn(a: Position, b: Position, c: Position) {
  return -orient2d(a[0], a[1], b[0], b[1], c[0], c[1]);
}

export class Vertex {
  readonly outgoing = new Map<Vertex, HalfEdge>();
  readonly position: Position;

  constructor(position: Position) {
    this.position = position;
  }
}

// The two directions of each segment are traversed independently. Each
// directed edge belongs to exactly one face, on its right.
export class HalfEdge {
  readonly from: Vertex;
  readonly to: Vertex;
  twin!: HalfEdge;
  next!: HalfEdge;
  face?: Face;

  constructor(from: Vertex, to: Vertex) {
    this.from = from;
    this.to = to;
  }
}

// Order rays counterclockwise, starting at the positive x axis. Splitting
// at the horizontal axis distinguishes opposite collinear rays.
function compareRays(a: HalfEdge, b: HalfEdge) {
  const origin = a.from.position;
  const p = a.to.position;
  const q = b.to.position;
  const lower = (v: Position) =>
    v[1] < origin[1] || (v[1] === origin[1] && v[0] < origin[0]);
  return Number(lower(p)) - Number(lower(q)) || turn(origin, q, p);
}

export class Graph {
  private vertices = new Map<number, Map<number, Vertex>>();
  private active: Vertex[] = [];

  private vertex(position: Position) {
    const [x, y] = position;
    let column = this.vertices.get(x);
    if (!column) {
      column = new Map();
      this.vertices.set(x, column);
    }
    let v = column.get(y);
    if (!v) {
      v = new Vertex(position);
      column.set(y, v);
    }
    return v;
  }

  addLine(coordinates: Position[]) {
    if (!coordinates.length) return;
    let from = this.vertex(coordinates[0]);
    for (let i = 1; i < coordinates.length; i++) {
      const to = this.vertex(coordinates[i]);
      if (from !== to && !from.outgoing.has(to)) {
        if (!from.outgoing.size) this.active.push(from);
        if (!to.outgoing.size) this.active.push(to);
        const forward = new HalfEdge(from, to);
        const backward = new HalfEdge(to, from);
        forward.twin = backward;
        backward.twin = forward;
        from.outgoing.set(to, forward);
        to.outgoing.set(from, backward);
      }
      from = to;
    }
  }

  // On arrival, leave on the next counterclockwise ray from the reverse
  // direction. This permutation of half-edges closes every boundary walk.
  link() {
    const edges: HalfEdge[] = [];
    for (const vertex of this.active) {
      const rays = Array.from(vertex.outgoing.values());
      for (const ray of rays) edges.push(ray);
      if (rays.length > 2) rays.sort(compareRays);
      for (let i = 0; i < rays.length; i++) {
        rays[i].twin.next = rays[(i + 1) % rays.length];
      }
    }
    return edges;
  }
}
