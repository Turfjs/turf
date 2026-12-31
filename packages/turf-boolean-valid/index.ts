import { Feature, Geometry, Position } from "geojson";
import { getGeom } from "@turf/invariant";
import { polygon, lineString } from "@turf/helpers";
import { booleanDisjoint } from "@turf/boolean-disjoint";
import { booleanCrosses } from "@turf/boolean-crosses";
import { lineIntersect } from "@turf/line-intersect";
import { booleanPointOnLine as isPointOnLine } from "@turf/boolean-point-on-line";
import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";

const GEOMETRY_COLLECTION_ENTRY_ALLOWED_TYPES = new Set([
  "Point",
  "LineString",
  "MultiLineString",
  "MultiPoint",
  "Polygon",
  "MultiPolygon",
]);

/**
 * booleanValid checks if the geometry is a valid according to the OGC Simple Feature Specification.
 *
 * @function
 * @param {Geometry|Feature<any>} feature GeoJSON Feature or Geometry
 * @returns {boolean} true/false
 * @example
 * var line = turf.lineString([[1, 1], [1, 2], [1, 3], [1, 4]]);
 *
 * turf.booleanValid(line); // => true
 * turf.booleanValid({foo: "bar"}); // => false
 */
function booleanValid(feature: Feature<any> | Geometry) {
  // Automatic False
  if (!feature.type) return false;

  // Parse GeoJSON
  const geom = getGeom(feature);
  const type = geom.type;
  const coords = geom.coordinates;

  switch (type) {
    case "Point":
      return coords.length > 1;
    case "MultiPoint":
      for (var i = 0; i < coords.length; i++) {
        if (coords[i].length < 2) return false;
      }
      return true;
    case "LineString":
      if (coords.length < 2) return false;
      for (var i = 0; i < coords.length; i++) {
        if (coords[i].length < 2) return false;
      }
      return true;
    case "MultiLineString":
      if (coords.length < 1) return false;
      for (var i = 0; i < coords.length; i++) {
        if (coords[i].length < 2) return false;
      }
      return true;
    case "Polygon":
      for (var i = 0; i < geom.coordinates.length; i++) {
        if (coords[i].length < 4) return false;
        if (!checkRingsClose(coords[i])) return false;
        if (checkRingsForSpikesPunctures(coords[i])) return false;
        if (checkRingSelfIntersects(coords[i])) return false;
        if (i > 0) {
          if (
            lineIntersect(polygon([coords[0]]), polygon([coords[i]])).features
              .length > 1
          )
            return false;
          if (!checkHoleInsideExterior(coords[0], coords[i])) return false;
        }
      }
      return true;
    case "MultiPolygon":
      for (var i = 0; i < geom.coordinates.length; i++) {
        var poly: any = geom.coordinates[i];

        for (var ii = 0; ii < poly.length; ii++) {
          if (poly[ii].length < 4) return false;
          if (!checkRingsClose(poly[ii])) return false;
          if (checkRingsForSpikesPunctures(poly[ii])) return false;
          if (checkRingSelfIntersects(poly[ii])) return false;
          if (ii === 0) {
            if (!checkPolygonAgainstOthers(poly, geom.coordinates, i))
              return false;
          }
          if (ii > 0) {
            if (
              lineIntersect(polygon([poly[0]]), polygon([poly[ii]])).features
                .length > 1
            )
              return false;
            if (!checkHoleInsideExterior(poly[0], poly[ii])) return false;
          }
        }
      }
      return true;
    case "GeometryCollection":
      if (!geom.geometries) {
        return false;
      }

      // To avoid situations where Geometry Collections nested within one another
      // could lead to a situation where there is an infinite validation loop,
      // we enforce the GeoJSON RFC recommendations
      // (https://datatracker.ietf.org/doc/html/rfc7946#section-3.1.8)
      // which states that we should not have Nested Geometry Collections
      return (
        Array.isArray(geom.geometries) &&
        geom.geometries.length > 0 &&
        geom.geometries.every(
          (geometry: Geometry) =>
            GEOMETRY_COLLECTION_ENTRY_ALLOWED_TYPES.has(geometry.type) &&
            booleanValid(geometry)
        )
      );
    default:
      return false;
  }
}

function checkRingsClose(geom: Position[]) {
  return (
    geom[0][0] === geom[geom.length - 1][0] &&
    geom[0][1] === geom[geom.length - 1][1]
  );
}

function checkRingsForSpikesPunctures(geom: Position[]) {
  for (var i = 0; i < geom.length - 1; i++) {
    var point = geom[i];
    for (var ii = i + 1; ii < geom.length - 2; ii++) {
      var seg = [geom[ii], geom[ii + 1]];
      if (isPointOnLine(point, lineString(seg))) return true;
    }
  }
  return false;
}

// A ring must be simple: non-adjacent segments may not cross or touch, and
// the ring must enclose an area. The spike/puncture check above only tests
// vertices against later segments, so a crossing between segment interiors
// (e.g. a bowtie ring) would otherwise pass.
function checkRingSelfIntersects(geom: Position[]) {
  var segments = geom.length - 1;
  var area = 0;
  for (var i = 0; i < segments; i++) {
    area += geom[i][0] * geom[i + 1][1] - geom[i + 1][0] * geom[i][1];
  }
  if (area === 0) return true;
  for (var a = 0; a < segments; a++) {
    for (var b = a + 1; b < segments; b++) {
      // Adjacent segments share a vertex; the first and last segments meet
      // at the closing position.
      if (b === a + 1) continue;
      if (a === 0 && b === segments - 1) continue;
      if (segmentsIntersect(geom[a], geom[a + 1], geom[b], geom[b + 1]))
        return true;
    }
  }
  return false;
}

function segmentsIntersect(
  p1: Position,
  p2: Position,
  p3: Position,
  p4: Position
) {
  var d1 = direction(p3, p4, p1);
  var d2 = direction(p3, p4, p2);
  var d3 = direction(p1, p2, p3);
  var d4 = direction(p1, p2, p4);
  if (
    ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
    ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
  )
    return true;
  // Collinear cases: an endpoint lying on the other segment is an
  // intersection (touching or overlapping).
  if (d1 === 0 && onSegment(p3, p1, p4)) return true;
  if (d2 === 0 && onSegment(p3, p2, p4)) return true;
  if (d3 === 0 && onSegment(p1, p3, p2)) return true;
  if (d4 === 0 && onSegment(p1, p4, p2)) return true;
  return false;
}

function direction(a: Position, b: Position, c: Position) {
  return (c[0] - a[0]) * (b[1] - a[1]) - (b[0] - a[0]) * (c[1] - a[1]);
}

function onSegment(a: Position, point: Position, b: Position) {
  return (
    point[0] >= Math.min(a[0], b[0]) &&
    point[0] <= Math.max(a[0], b[0]) &&
    point[1] >= Math.min(a[1], b[1]) &&
    point[1] <= Math.max(a[1], b[1])
  );
}

// An interior ring must lie inside the exterior ring. Counting boundary
// intersections is not enough: a hole completely outside (or enclosing) the
// exterior ring intersects it zero times and would otherwise pass. Touching
// the exterior at a vertex stays valid, so boundary points count as inside.
function checkHoleInsideExterior(exterior: Position[], hole: Position[]) {
  var exteriorPolygon = polygon([exterior]);
  for (var i = 0; i < hole.length - 1; i++) {
    if (!booleanPointInPolygon(hole[i], exteriorPolygon)) return false;
  }
  return true;
}

function checkPolygonAgainstOthers(
  poly: Position[][],
  geom: Position[][][],
  index: number
) {
  var polyToCheck = polygon(poly);
  for (var i = index + 1; i < geom.length; i++) {
    if (!booleanDisjoint(polyToCheck, polygon(geom[i]))) {
      if (booleanCrosses(polyToCheck, lineString(geom[i][0]))) return false;
    }
  }
  return true;
}

export { booleanValid };
export default booleanValid;
