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
  const finalCoords: [number, number][] = [];
  let previous: [[number, number], [number, number]] | undefined;

  for (let i = 1; i < coords.length; i++) {
    const start = coords[i - 1];
    const end = coords[i];
    if (start[0] === end[0] && start[1] === end[1]) continue;

    const segment = processSegment(start, end, offsetDegrees);
    if (previous) {
      segment[0] = intersection(segment, previous) || segment[0];
    }

    // Repeated positions share the join of the two non-zero segments.
    finalCoords.push(segment[0]);
    while (finalCoords.length < i) {
      finalCoords.push([...segment[0]]);
    }
    previous = segment;
  }

  // With no direction to offset, keep the line at its original position.
  const last = previous ? previous[1] : coords[0];
  while (finalCoords.length < coords.length) {
    finalCoords.push([last[0], last[1]]);
  }
  return lineString(
    finalCoords,
    line.type === "Feature" ? line.properties : {}
  );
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
