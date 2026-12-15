import type { Position } from "geojson";
import { turn, type HalfEdge, type Vertex } from "./Graph.js";

// One walk per face in a connected component. The exterior walk has no
// shell. It may later be located inside a face of another component.
export interface Face {
  leftmost: Position;
  shell?: Position[];
  holes: Position[][];
  owner?: Face;
}

function before(a: Position, b: Position) {
  return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
}

function addRing(face: Face, vertices: Vertex[]) {
  const ring = vertices.map((v) => v.position);
  let left = 0;
  for (let i = 1; i < ring.length; i++) {
    if (before(ring[i], ring[left])) left = i;
  }
  // At an extreme vertex the local turn gives the winding without
  // summing products of potentially very large absolute coordinates.
  const orientation = turn(
    ring[(left + ring.length - 1) % ring.length],
    ring[left],
    ring[(left + 1) % ring.length]
  );
  if (!orientation) return;
  ring.push(ring[0]);
  if (orientation < 0) face.shell = ring;
  else face.holes.push(ring);
}

// A face can visit a cut vertex repeatedly, e.g. at the meeting point
// of two touching rings. Keep just the open path on the stack. Closing a
// cycle removes its vertices except the junction where the walk continues.
export function traceFaces(edges: HalfEdge[]) {
  const faces: Face[] = [];
  for (const start of edges) {
    if (start.face) continue;
    const face: Face = { leftmost: start.from.position, holes: [] };
    const stack = [start.from];
    const indices = new Map<Vertex, number>([[start.from, 0]]);
    let edge = start;
    do {
      edge.face = face;
      const next = edge.to;
      if (before(next.position, face.leftmost)) face.leftmost = next.position;
      const index = indices.get(next);
      if (index === undefined) {
        indices.set(next, stack.length);
        stack.push(next);
      } else {
        // Bridges and dangles close two-edge excursions, never rings.
        if (stack.length - index >= 3) addRing(face, stack.slice(index));
        while (stack.length > index + 1) indices.delete(stack.pop()!);
      }
      edge = edge.next;
    } while (edge !== start);
    faces.push(face);
  }
  return faces;
}
