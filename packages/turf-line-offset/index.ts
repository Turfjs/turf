import { flattenEach } from "@turf/meta";
import { getCoords, getType } from "@turf/invariant";
import {
  degreesToRadians,
  isObject,
  lineString,
  multiLineString,
  lengthToDegrees,
  Units,
} from "@turf/helpers";
import { Feature, LineString, MultiLineString, Position } from "geojson";

/**
 * Takes a {@link LineString|line} and returns a {@link LineString|line} at offset by the specified distance.
 *
 * @function
 * @param {Geometry|Feature<LineString|MultiLineString>} geojson input GeoJSON
 * @param {number} distance distance to offset the line (can be of negative value)
 * @param {Object} [options={}] Optional parameters
 * @param {Units} [options.units='kilometers'] Supports all valid Turf {@link https://turfjs.org/docs/api/types/Units Units}.
 * @returns {Feature<LineString|MultiLineString>} Line offset from the input line
 * @example
 * var line = turf.lineString([[-83, 30], [-84, 36], [-78, 41]], { "stroke": "#F00" });
 *
 * var offsetLine = turf.lineOffset(line, 2, {units: 'miles'});
 *
 * //addToMap
 * var addToMap = [offsetLine, line]
 * offsetLine.properties.stroke = "#00F"
 */
function lineOffset<T extends LineString | MultiLineString>(
  geojson: Feature<T> | T,
  distance: number,
  options: { units?: Units } = {}
): Feature<T> {
  // Optional parameters
  options = options || {};
  if (!isObject(options)) throw new Error("options is invalid");
  const { units = "kilometers" } = options;

  // Valdiation
  if (!geojson) throw new Error("geojson is required");
  if (distance === undefined || distance === null || isNaN(distance))
    throw new Error("distance is required");

  var type = getType(geojson);
  var properties = geojson.type === "Feature" ? geojson.properties : {};

  switch (type) {
    case "LineString":
      return lineOffsetFeature(geojson, distance, units) as Feature<T>;
    case "MultiLineString":
      var coords: Position[][] = [];
      flattenEach(geojson, function (feature) {
        coords.push(
          lineOffsetFeature(feature, distance, units).geometry.coordinates
        );
      });
      return multiLineString(coords, properties) as Feature<T>;
    default:
      throw new Error("geometry " + type + " is not supported");
  }
}

/**
 * Line Offset
 *
 * @private
 * @param {Geometry|Feature<LineString>} line input line
 * @param {number} distance distance to offset the line (can be of negative value)
 * @param {string} [units=kilometers] units
 * @returns {Feature<LineString>} Line offset from the input line
 */
function lineOffsetFeature(
  line: Feature<LineString | MultiLineString> | LineString | MultiLineString,
  distance: number,
  units: Units
) {
  const offsetDegrees = lengthToDegrees(distance, units);
  const coords = getCoords(line);
  const finalCoords: [number, number][] = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const current = coords[i];
    const next = coords[i + 1];
    const [start, end] = processSegment(current, next, offsetDegrees);
    const join =
      i > 0 && joinSegments(coords[i - 1], current, next, offsetDegrees);
    finalCoords.push(join || start);
    if (i === coords.length - 2) finalCoords.push(end);
  }
  return lineString(
    finalCoords,
    line.type === "Feature" ? line.properties : {}
  );
}

// Use one longitude scale at the join so nearly parallel segments share
// the same local coordinate system even when their midpoints differ.
function joinSegments(
  previous: Position,
  vertex: Position,
  next: Position,
  offset: number
): [number, number] | false {
  const cosLat = Math.cos(degreesToRadians(vertex[1]));
  const dx1 = (vertex[0] - previous[0]) * cosLat;
  const dy1 = vertex[1] - previous[1];
  const dx2 = (next[0] - vertex[0]) * cosLat;
  const dy2 = next[1] - vertex[1];
  const length1 = Math.hypot(dx1, dy1);
  const length2 = Math.hypot(dx2, dy2);
  if (cosLat < Number.EPSILON || length1 === 0 || length2 === 0) return false;

  // At a reversal the normals cancel. Fall back to the outgoing segment.
  const scale = 1 + (dx1 * dx2 + dy1 * dy2) / (length1 * length2);
  if (scale < 1e-12) return false;

  // Scale the sum of the clockwise unit normals to offset both segments.
  const normalX = dy1 / length1 + dy2 / length2;
  const normalY = -dx1 / length1 - dx2 / length2;
  return [
    vertex[0] + (offset * normalX) / scale / cosLat,
    vertex[1] + (offset * normalY) / scale,
  ];
}

/**
 * Process Segment
 * Inspiration taken from http://stackoverflow.com/questions/2825412/draw-a-parallel-line
 *
 * @private
 * @param {Array<number>} point1 Point coordinates
 * @param {Array<number>} point2 Point coordinates
 * @param {number} offset Offset
 * @returns {Array<Array<number>>} offset points
 */
function processSegment(
  point1: [number, number],
  point2: [number, number],
  offset: number
): [[number, number], [number, number]] {
  // Scale longitude to the same local distance scale as latitude.
  const cosLat = Math.cos(degreesToRadians((point1[1] + point2[1]) / 2));
  const dx = (point2[0] - point1[0]) * cosLat;
  const dy = point2[1] - point1[1];
  const length = Math.hypot(dx, dy);
  if (cosLat < Number.EPSILON || length === 0) {
    return [[...point1], [...point2]];
  }

  // Rotate clockwise for a positive offset, then convert back to degrees.
  const offsetLon = (offset * dy) / length / cosLat;
  const offsetLat = (-offset * dx) / length;
  return [
    [point1[0] + offsetLon, point1[1] + offsetLat],
    [point2[0] + offsetLon, point2[1] + offsetLat],
  ];
}

export { lineOffset };
export default lineOffset;
