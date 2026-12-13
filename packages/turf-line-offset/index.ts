import { flattenEach } from "@turf/meta";
import { getCoords, getType } from "@turf/invariant";
import {
  isObject,
  lineString,
  multiLineString,
  lengthToDegrees,
  Units,
} from "@turf/helpers";
import { intersection } from "./lib/intersection.js";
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
  const last = coords.length - 1;
  const closed =
    last >= 3 &&
    coords[0][0] === coords[last][0] &&
    coords[0][1] === coords[last][1];
  const finalCoords: [number, number][] = [];

  // On a closed line the first corner also has an incoming segment.
  let previous = closed
    ? processSegment(coords[last - 1], coords[last], offsetDegrees)
    : undefined;
  for (let i = 0; i < last; i++) {
    const segment = processSegment(coords[i], coords[i + 1], offsetDegrees);
    // Trimming a segment in place can collapse it before the next join.
    const join =
      previous && joinSegments(coords[i], previous, segment, offsetDegrees);
    finalCoords.push(join || segment[0]);
    previous = segment;
  }
  if (previous) {
    finalCoords.push(closed ? [...finalCoords[0]] : previous[1]);
  }
  return lineString(
    finalCoords,
    line.type === "Feature" ? line.properties : {}
  );
}

type Segment = [[number, number], [number, number]];

function joinSegments(
  point: Position,
  previous: Segment,
  next: Segment,
  offset: number
): [number, number] | false {
  // These are the two shifts of the same source vertex.
  const ax = previous[1][0] - point[0];
  const ay = previous[1][1] - point[1];
  const bx = next[0][0] - point[0];
  const by = next[0][1] - point[1];
  const dot = ax * bx + ay * by;
  // Use the line intersection on sharper turns, where the shifts can cancel.
  if (dot <= 0) return intersection(next, previous);

  // On a nearly straight edge, intersecting the shifted lines amplifies
  // rounding errors. Both shifts have length |offset|. Scale their sum
  // so its projection onto each shift is still |offset|.
  const squared = offset * offset;
  const scale = squared / (squared + dot);
  return [point[0] + scale * (ax + bx), point[1] + scale * (ay + by)];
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
): Segment {
  var L = Math.sqrt(
    (point1[0] - point2[0]) * (point1[0] - point2[0]) +
      (point1[1] - point2[1]) * (point1[1] - point2[1])
  );

  var out1x = point1[0] + (offset * (point2[1] - point1[1])) / L;
  var out2x = point2[0] + (offset * (point2[1] - point1[1])) / L;
  var out1y = point1[1] + (offset * (point1[0] - point2[0])) / L;
  var out2y = point2[1] + (offset * (point1[0] - point2[0])) / L;
  return [
    [out1x, out1y],
    [out2x, out2y],
  ];
}

export { lineOffset };
export default lineOffset;
