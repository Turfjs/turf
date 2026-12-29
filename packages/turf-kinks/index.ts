import {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  MultiPolygon,
  Point,
  Polygon,
  Position,
} from "geojson";
import { point } from "@turf/helpers";

/**
 * Takes a {@link LineString|linestring}, {@link MultiLineString|multi-linestring},
 * {@link MultiPolygon|multi-polygon} or {@link Polygon|polygon} and
 * returns {@link Point|points} at all self-intersections.
 *
 * @function
 * @param {Feature<LineString|MultiLineString|MultiPolygon|Polygon>} featureIn input feature
 * @returns {FeatureCollection<Point>} self-intersections
 * @example
 * var poly = turf.polygon([[
 *   [-12.034835, 8.901183],
 *   [-12.060413, 8.899826],
 *   [-12.03638, 8.873199],
 *   [-12.059383, 8.871418],
 *   [-12.034835, 8.901183]
 * ]]);
 *
 * var kinks = turf.kinks(poly);
 *
 * //addToMap
 * var addToMap = [poly, kinks]
 */
function kinks<T extends LineString | MultiLineString | Polygon | MultiPolygon>(
  featureIn: Feature<T> | T
): FeatureCollection<Point> {
  let coordinates: any;
  let feature: any;
  const results: FeatureCollection<Point> = {
    type: "FeatureCollection",
    features: [],
  };
  if (featureIn.type === "Feature") {
    feature = featureIn.geometry;
  } else {
    feature = featureIn;
  }
  if (feature.type === "LineString") {
    coordinates = [feature.coordinates];
  } else if (feature.type === "MultiLineString") {
    coordinates = feature.coordinates;
  } else if (feature.type === "MultiPolygon") {
    coordinates = [].concat(...feature.coordinates);
  } else if (feature.type === "Polygon") {
    coordinates = feature.coordinates;
  } else {
    throw new Error(
      "Input must be a LineString, MultiLineString, " +
        "Polygon, or MultiPolygon Feature or Geometry"
    );
  }
  coordinates.forEach((line1: any) => {
    coordinates.forEach((line2: any) => {
      for (let i = 0; i < line1.length - 1; i++) {
        // start iteration at i, intersections for k < i have already
        // been checked in previous outer loop iterations
        for (let k = i; k < line2.length - 1; k++) {
          if (line1 === line2) {
            // segments are adjacent and always share a vertex, not a kink
            if (Math.abs(i - k) === 1) {
              continue;
            }
            // first and last segment in a closed lineString or ring always share a vertex, not a kink
            if (
              // segments are first and last segment of lineString
              i === 0 &&
              k === line1.length - 2 &&
              // lineString is closed
              line1[i][0] === line1[line1.length - 1][0] &&
              line1[i][1] === line1[line1.length - 1][1]
            ) {
              continue;
            }
          }

          const intersection: any = lineIntersects(
            line1[i][0],
            line1[i][1],
            line1[i + 1][0],
            line1[i + 1][1],
            line2[k][0],
            line2[k][1],
            line2[k + 1][0],
            line2[k + 1][1]
          );
          if (intersection) {
            if (
              line1 !== line2 &&
              (feature.type === "Polygon" || feature.type === "MultiPolygon") &&
              isRingTouch(line1, i, line2, k)
            ) {
              continue;
            }
            results.features.push(point([intersection[0], intersection[1]]));
          }
        }
      }
    });
  });
  return results;
}

// At a shared vertex, two rings cross only if their edges alternate
// in angular order. Compare the input vertices, since the calculated
// intersection can differ from a shared endpoint by rounding.
function isRingTouch(
  first: Position[],
  i: number,
  second: Position[],
  k: number
) {
  const same = (a: Position, b: Position) => a[0] === b[0] && a[1] === b[1];
  const p =
    same(first[i], second[k]) || same(first[i], second[k + 1]) ? i : i + 1;
  const q = same(first[p], second[k]) ? k : k + 1;
  if (!same(first[p], second[q])) return false;

  const [x, y] = first[p];
  function directions(ring: Position[], j: number) {
    const n = ring.length - 1;
    return [ring[(j + n - 1) % n], ring[(j + 1) % n]].map(([vx, vy]) => {
      const dx = vx - x;
      const dy = vy - y;
      return { ring, dx, dy, half: dy < 0 || (dy === 0 && dx < 0) ? 1 : 0 };
    });
  }

  // Order rays by half-plane and cross product. This keeps signed zeros
  // together and avoids rounding distinct directions to the same angle.
  const rays = [...directions(first, p), ...directions(second, q)];
  if (rays.some(({ dx, dy }) => dx === 0 && dy === 0)) return false;
  type Ray = (typeof rays)[number];
  const compare = (a: Ray, b: Ray) =>
    a.half - b.half || a.dy * b.dx - a.dx * b.dy;
  rays.sort(compare);
  // Coincident rays retain the existing intersection behavior.
  if (rays.some((r, i) => i > 0 && compare(rays[i - 1], r) === 0)) return false;
  return rays[0].ring !== rays[2].ring;
}

// modified from http://jsfiddle.net/justin_c_rounds/Gd2S2/light/
function lineIntersects(
  line1StartX: any,
  line1StartY: any,
  line1EndX: any,
  line1EndY: any,
  line2StartX: any,
  line2StartY: any,
  line2EndX: any,
  line2EndY: any
) {
  // if the lines intersect, the result contains the x and y of the
  // intersection (treating the lines as infinite) and booleans for whether
  // line segment 1 or line segment 2 contain the point
  let denominator;
  let a;
  let b;
  let numerator1;
  let numerator2;
  const result = {
    x: null,
    y: null,
    onLine1: false,
    onLine2: false,
  };
  denominator =
    (line2EndY - line2StartY) * (line1EndX - line1StartX) -
    (line2EndX - line2StartX) * (line1EndY - line1StartY);
  if (denominator === 0) {
    if (result.x !== null && result.y !== null) {
      return result;
    } else {
      return false;
    }
  }
  a = line1StartY - line2StartY;
  b = line1StartX - line2StartX;
  numerator1 = (line2EndX - line2StartX) * a - (line2EndY - line2StartY) * b;
  numerator2 = (line1EndX - line1StartX) * a - (line1EndY - line1StartY) * b;
  a = numerator1 / denominator;
  b = numerator2 / denominator;

  // if we cast these lines infinitely in both directions, they intersect here:
  result.x = line1StartX + a * (line1EndX - line1StartX);
  result.y = line1StartY + a * (line1EndY - line1StartY);

  // if line1 is a segment and line2 is infinite, they intersect if:
  if (a >= 0 && a <= 1) {
    result.onLine1 = true;
  }
  // if line2 is a segment and line1 is infinite, they intersect if:
  if (b >= 0 && b <= 1) {
    result.onLine2 = true;
  }
  // if line1 and line2 are segments, they intersect if both of the above are true
  if (result.onLine1 && result.onLine2) {
    return [result.x, result.y];
  } else {
    return false;
  }
}

export { kinks };
export default kinks;
