import {
  insert,
  remove,
  faceAt,
  type ActiveNode,
  type Segment,
} from "./activeSegments.js";
import type { HalfEdge } from "./Graph.js";
import type { Face } from "./faces.js";

type Event =
  | { x: number; kind: "query"; face: Face }
  | { x: number; kind: "end" | "start"; segment: Segment };

// Queries need the state immediately to the left. Remove ending segments
// before inserting starting ones so rays at a junction never overlap.
const order = { query: 0, end: 1, start: 2 };

// Look just to the left of each component's leftmost vertex. The face
// above the first segment below that point contains the component. If
// that face is itself exterior, its owner was resolved at a smaller x.
// This avoids testing every hole against every possible shell.
export function assignHoles(edges: HalfEdge[], faces: Face[]) {
  const exterior = faces.filter((face) => !face.shell);
  if (exterior.length < 2) return;
  const events: Event[] = exterior.map((face) => ({
    x: face.leftmost[0],
    kind: "query",
    face,
  }));
  for (const edge of edges) {
    const left = edge.from.position;
    const right = edge.to.position;
    // Keep one direction per segment. Its twin has the face above it.
    // Vertical segments never intersect the line just before an event.
    if (left[0] >= right[0]) continue;
    const segment = { left, right, above: edge.twin.face! };
    events.push(
      { x: left[0], kind: "start", segment },
      { x: right[0], kind: "end", segment }
    );
  }
  events.sort((a, b) => a.x - b.x || order[a.kind] - order[b.kind]);
  let active: ActiveNode | undefined;
  for (const event of events) {
    if (event.kind === "start") active = insert(active, event.segment);
    else if (event.kind === "end") active = remove(active, event.segment);
    else if (event.kind === "query") {
      const face = event.face;
      const adjacent = faceAt(active, face.leftmost);
      if (!adjacent) continue;
      face.owner = adjacent.shell ? adjacent : adjacent.owner;
      if (face.owner) {
        for (const hole of face.holes) face.owner.holes.push(hole);
      }
    }
  }
}
