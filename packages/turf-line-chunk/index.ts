import { distance } from "@turf/distance";
import { lineSliceAlong } from "@turf/line-slice-along";
import { flattenEach } from "@turf/meta";
import { featureCollection, isObject, Units } from "@turf/helpers";
import type {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  GeoJSON,
  GeometryCollection,
} from "geojson";

/**
 * Divides a {@link LineString} into chunks of a specified length.
 * If the line is shorter than the segment length then the original line is returned.
 *
 * @function
 * @param {FeatureCollection|Geometry|Feature<LineString|MultiLineString>} geojson the lines to split
 * @param {number} segmentLength how long to make each segment
 * @param {Object} [options={}] Optional parameters
 * @param {Units} [options.units='kilometers'] Supports all valid Turf {@link https://turfjs.org/docs/api/types/Units Units}
 * @param {boolean} [options.reverse=false] reverses coordinates to start the first chunked segment at the end
 * @returns {FeatureCollection<LineString>} collection of line segments
 * @example
 * var line = turf.lineString([[-95, 40], [-93, 45], [-85, 50]]);
 *
 * var chunk = turf.lineChunk(line, 15, {units: 'miles'});
 *
 * //addToMap
 * var addToMap = [chunk];
 */
function lineChunk<T extends LineString | MultiLineString>(
  geojson: GeoJSON<T> | GeoJSON<GeometryCollection<T>>,
  segmentLength: number,
  options: {
    units?: Units;
    reverse?: boolean;
  } = {}
): FeatureCollection<LineString> {
  // Optional parameters
  if (!isObject(options)) throw new Error("options is invalid");
  const { units = "kilometers", reverse = false } = options;

  // Validation
  if (!geojson) throw new Error("geojson is required");
  if (segmentLength <= 0) {
    throw new Error("segmentLength must be greater than 0");
  }

  // Container
  const results: Feature<LineString>[] = [];

  // Flatten each feature to simple LineString
  flattenEach(geojson, (feature) => {
    // reverses coordinates to start the first chunked segment at the end
    if (reverse) {
      feature.geometry.coordinates = feature.geometry.coordinates.reverse();
    }

    sliceLineSegments(feature, segmentLength, units, (segment) => {
      results.push(segment);
    });
  });
  return featureCollection(results);
}

/**
 * Slice Line Segments
 *
 * @private
 * @param {Feature<LineString>} line GeoJSON LineString
 * @param {number} segmentLength how long to make each segment
 * @param {Units}[units='kilometers'] Supports all valid Turf {@link https://turfjs.org/docs/api/types/Units Units}
 * @param {Function} callback iterate over sliced line segments
 * @returns {void}
 */
function sliceLineSegments(
  line: Feature<LineString>,
  segmentLength: number,
  units: Units,
  callback: (feature: Feature<LineString>) => void
): void {
  const coords = line.geometry.coordinates;

  // Distance along the line to each vertex
  const travelled = [0];
  for (let i = 1; i < coords.length; i++) {
    travelled.push(
      travelled[i - 1] + distance(coords[i - 1], coords[i], { units })
    );
  }
  const lineLength = travelled[travelled.length - 1];

  // If the line is shorter than the segment length then the orginal line is returned.
  if (lineLength <= segmentLength) {
    return callback(line);
  }

  var numberOfSegments = lineLength / segmentLength;

  // If numberOfSegments is integer, no need to plus 1
  if (!Number.isInteger(numberOfSegments)) {
    numberOfSegments = Math.floor(numberOfSegments) + 1;
  }

  // Only pass the vertices around each chunk to lineSliceAlong, as it walks the
  // line from its first vertex every time.
  let first = 0;
  let last = 0;
  for (let i = 0; i < numberOfSegments; i++) {
    const start = segmentLength * i;
    const stop = segmentLength * (i + 1);

    // First vertices at or after the start and the end of the chunk
    while (first < coords.length - 1 && travelled[first] < start) first++;
    while (last < coords.length - 1 && travelled[last] < stop) last++;
    const from = travelled[first] > start ? first - 1 : first;

    const outline = lineSliceAlong(
      { type: "LineString", coordinates: coords.slice(from, last + 1) },
      start - travelled[from],
      stop - travelled[from],
      { units }
    );
    callback(outline);
  }
}

export { lineChunk };
export default lineChunk;
