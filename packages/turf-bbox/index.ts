import { BBox } from "geojson";
import { AllGeoJSON } from "@turf/helpers";
import { coordEach, flattenEach } from "@turf/meta";

/**
 * Calculates the bounding box for any GeoJSON object, including FeatureCollection.
 * Uses geojson.bbox if available and options.recompute is not set.
 * With antimeridian enabled, cut lines and polygons crossing the antimeridian
 * into separate parts first (RFC 7946 section 3.1.9). An uncut line from
 * -170 to 170 spans 340 degrees. Longitudes outside [-180, 180] are not wrapped.
 *
 * @function
 * @param {GeoJSON} geojson any GeoJSON object
 * @param {Object} [options={}] Optional parameters
 * @param {boolean} [options.recompute] Whether to ignore an existing bbox property on geojson
 * @param {boolean} [options.antimeridian=false] Allow a narrower box crossing the antimeridian
 * @returns {BBox} [west, south, east, north]. West exceeds east for a crossing box.
 * @example
 * var line = turf.lineString([[-74, 40], [-78, 42], [-82, 35]]);
 * var bbox = turf.bbox(line);
 * var bboxPolygon = turf.bboxPolygon(bbox);
 *
 * //addToMap
 * var addToMap = [line, bboxPolygon]
 */
function bbox(
  geojson: AllGeoJSON,
  options: {
    recompute?: boolean;
    antimeridian?: boolean;
  } = {}
): BBox {
  if (geojson.bbox != null && true !== options.recompute) {
    return geojson.bbox;
  }
  const result: BBox = [Infinity, Infinity, -Infinity, -Infinity];
  coordEach(geojson, (coord) => {
    if (result[0] > coord[0]) {
      result[0] = coord[0];
    }
    if (result[1] > coord[1]) {
      result[1] = coord[1];
    }
    if (result[2] < coord[0]) {
      result[2] = coord[0];
    }
    if (result[3] < coord[1]) {
      result[3] = coord[1];
    }
  });
  if (
    options.antimeridian &&
    result[0] >= -180 &&
    result[2] <= 180 &&
    result[2] - result[0] > 180
  ) {
    // Removing a gap between individual vertices could cut through a line or
    // polygon. Each connected part occupies its entire longitude interval.
    const intervals: [number, number][] = [];
    flattenEach(geojson, (part) => {
      const [west, , east] = bbox(part, { recompute: true });
      if (west <= east) intervals.push([west, east]);
    });
    intervals.sort((a, b) => a[0] - b[0]);

    // Start with the gap outside the ordinary box so it wins ties. The
    // complement of the largest uncovered gap is the shortest covering arc.
    let largestGap = 360 - (result[2] - result[0]);
    let coveredEast = result[0];
    for (const [west, east] of intervals) {
      const gap = west - coveredEast;
      if (gap > largestGap) {
        largestGap = gap;
        result[0] = west;
        result[2] = coveredEast;
      }
      coveredEast = Math.max(coveredEast, east);
    }
  }
  return result;
}

export { bbox };
export default bbox;
