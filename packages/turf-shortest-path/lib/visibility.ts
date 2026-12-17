import type { FeatureCollection, Polygon, Position } from "geojson";
import { segmentEach } from "@turf/meta";
import RBush from "rbush";
import { orient2d } from "robust-predicates";

function bounds(a: Position, b: Position) {
  return {
    minX: Math.min(a[0], b[0]),
    minY: Math.min(a[1], b[1]),
    maxX: Math.max(a[0], b[0]),
    maxY: Math.max(a[1], b[1]),
  };
}

interface Segment extends ReturnType<typeof bounds> {
  a: Position;
  b: Position;
}

function side(a: Position, b: Position, p: Position) {
  return Math.sign(orient2d(a[0], a[1], b[0], b[1], p[0], p[1]));
}

// Both endpoints of the route start outside the obstacles. If every link
// avoids all ring boundaries, no intermediate point can enter an obstacle.
export function visibility(obstacles: FeatureCollection<Polygon>) {
  const segments: Segment[] = [];
  segmentEach(obstacles, (segment) => {
    const [a, b] = segment!.geometry.coordinates;
    segments.push({ ...bounds(a, b), a, b });
  });
  const tree = new RBush<Segment>().load(segments);

  return (from: Position, to: Position) => {
    for (const { a, b } of tree.search(bounds(from, to))) {
      // The index already checked inclusive bounding box overlap, so
      // collinear overlap, vertex contact and proper crossings all block.
      if (
        side(from, to, a) * side(from, to, b) <= 0 &&
        side(a, b, from) * side(a, b, to) <= 0
      )
        return false;
    }
    return true;
  };
}
