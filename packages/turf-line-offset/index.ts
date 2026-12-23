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
  var segments: [[number, number], [number, number]][] = [];
  var offsetDegrees = lengthToDegrees(distance, units);
  var coords = getCoords(line);
  var finalCoords: [number, number][] = [];
  coords.forEach(function (currentCoords, index) {
    if (index !== coords.length - 1) {
      var segment = processSegment(
        currentCoords,
        coords[index + 1],
        offsetDegrees
      );
      segments.push(segment);
      if (index > 0) {
        var seg2Coords = segments[index - 1];
        var intersects = intersection(segment, seg2Coords);

        // Handling for line segments that aren't straight
        if (intersects !== false) {
          seg2Coords[1] = intersects;
          segment[0] = intersects;
        }

        finalCoords.push(seg2Coords[0]);
        if (index === coords.length - 2) {
          finalCoords.push(segment[0]);
          finalCoords.push(segment[1]);
        }
      }
      // Handling for lines that only have 1 segment
      if (coords.length === 2) {
        finalCoords.push(segment[0]);
        finalCoords.push(segment[1]);
      }
    }
  });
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
