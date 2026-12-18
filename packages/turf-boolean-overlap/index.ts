import { Feature, Geometry, Position } from "geojson";
import { segmentEach } from "@turf/meta";
import { getGeom } from "@turf/invariant";
import { lineIntersect } from "@turf/line-intersect";
import { geojsonEquality } from "geojson-equality-ts";

/**
 * Compares two geometries of the same dimension and returns true if their intersection set results in a geometry
 * different from both but of the same dimension. It applies to Polygon/Polygon, LineString/LineString,
 * Multipoint/Multipoint, MultiLineString/MultiLineString and MultiPolygon/MultiPolygon.
 *
 * In other words, it returns true if the two geometries overlap, provided that neither completely contains the other.
 *
 * @function
 * @param  {Geometry|Feature<LineString|MultiLineString|Polygon|MultiPolygon>} feature1 input
 * @param  {Geometry|Feature<LineString|MultiLineString|Polygon|MultiPolygon>} feature2 input
 * @returns {boolean} true/false
 * @example
 * var poly1 = turf.polygon([[[0,0],[0,5],[5,5],[5,0],[0,0]]]);
 * var poly2 = turf.polygon([[[1,1],[1,6],[6,6],[6,1],[1,1]]]);
 * var poly3 = turf.polygon([[[10,10],[10,15],[15,15],[15,10],[10,10]]]);
 *
 * turf.booleanOverlap(poly1, poly2)
 * //=true
 * turf.booleanOverlap(poly2, poly3)
 * //=false
 */
function booleanOverlap(
  feature1: Feature<any> | Geometry,
  feature2: Feature<any> | Geometry
): boolean {
  const geom1 = getGeom(feature1);
  const geom2 = getGeom(feature2);
  const type1 = geom1.type;
  const type2 = geom2.type;

  if (
    (type1 === "MultiPoint" && type2 !== "MultiPoint") ||
    ((type1 === "LineString" || type1 === "MultiLineString") &&
      type2 !== "LineString" &&
      type2 !== "MultiLineString") ||
    ((type1 === "Polygon" || type1 === "MultiPolygon") &&
      type2 !== "Polygon" &&
      type2 !== "MultiPolygon")
  ) {
    throw new Error("features must be of the same type");
  }
  if (type1 === "Point") throw new Error("Point geometry not supported");

  // features must be not equal
  if (geojsonEquality(feature1 as any, feature2 as any, { precision: 6 }))
    return false;

  let overlap = 0;

  switch (type1) {
    case "MultiPoint": {
      const key = ([x, y]: Position) => `${x},${y}`;
      const points1 = new Set(geom1.coordinates.map(key));
      const points2 = new Set(geom2.coordinates.map(key));
      let shared = 0;
      for (const point of points1) {
        if (points2.has(point)) shared++;
      }
      return shared > 0 && shared < points1.size && shared < points2.size;
    }

    case "LineString":
    case "MultiLineString": {
      const first = segments(geom1);
      const second = segments(geom2);
      return partiallyCovered(first, second) && partiallyCovered(second, first);
    }

    case "Polygon":
    case "MultiPolygon":
      segmentEach(feature1, (segment1) => {
        segmentEach(feature2, (segment2) => {
          if (lineIntersect(segment1!, segment2!).features.length) overlap++;
        });
      });
      break;
  }

  return overlap > 0;
}

function segments(geometry: Geometry) {
  const result: Position[][] = [];
  segmentEach(geometry, (segment) => {
    if (segment) result.push(segment.geometry.coordinates);
  });
  return result;
}

// A line must have both shared and unshared length. One segment may be
// covered by several parts of the other line, in either direction.
function partiallyCovered(line: Position[][], other: Position[][]): boolean {
  let shared = false;
  let uncovered = false;
  for (const [a, b] of line) {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    if (dx === 0 && dy === 0) continue;

    // Project collinear segments onto the longer axis and merge their spans.
    const axis = Math.abs(dx) > Math.abs(dy) ? 0 : 1;
    const start = Math.min(a[axis], b[axis]);
    const end = Math.max(a[axis], b[axis]);
    const spans: [number, number][] = [];
    for (const [c, d] of other) {
      if (
        dx * (c[1] - a[1]) !== dy * (c[0] - a[0]) ||
        dx * (d[1] - a[1]) !== dy * (d[0] - a[0])
      )
        continue;
      const lo = Math.max(start, Math.min(c[axis], d[axis]));
      const hi = Math.min(end, Math.max(c[axis], d[axis]));
      if (lo < hi) spans.push([lo, hi]);
    }

    if (spans.length) shared = true;
    let coveredTo = start;
    for (const [lo, hi] of spans.sort((a, b) => a[0] - b[0])) {
      if (lo > coveredTo) break;
      coveredTo = Math.max(coveredTo, hi);
    }
    if (coveredTo < end) uncovered = true;
    if (shared && uncovered) return true;
  }
  return false;
}

export { booleanOverlap };
export default booleanOverlap;
