import {
  Feature,
  GeoJsonProperties,
  MultiPoint,
  Point,
  Position,
} from "geojson";
import { convex } from "@turf/convex";
import { centroid } from "@turf/centroid";
import { AllGeoJSON, point } from "@turf/helpers";
import { getType, getCoord } from "@turf/invariant";
import { coordEach, geomEach } from "@turf/meta";

/**
 * Takes any {@link Feature} or a {@link FeatureCollection} and returns its [center of mass](https://en.wikipedia.org/wiki/Center_of_mass) using this formula: [Centroid of Polygon](https://en.wikipedia.org/wiki/Centroid#Centroid_of_polygon).
 * For point sets spanning the antimeridian in less than 180 degrees of longitude,
 * longitudes are unwrapped before computing the planar convex hull and its center.
 *
 * @function
 * @param {GeoJSON} geojson GeoJSON to be centered
 * @param {Object} [options={}] Optional Parameters
 * @param {Object} [options.properties={}] Translate Properties to Feature
 * @returns {Feature<Point>} the center of mass
 * @example
 * var polygon = turf.polygon([[[-81, 41], [-88, 36], [-84, 31], [-80, 33], [-77, 39], [-81, 41]]]);
 *
 * var center = turf.centerOfMass(polygon);
 *
 * //addToMap
 * var addToMap = [polygon, center]
 */
function centerOfMass<P extends GeoJsonProperties = GeoJsonProperties>(
  geojson: any,
  options: {
    properties?: P;
  } = {}
): Feature<Point, P> {
  switch (getType(geojson)) {
    case "Point":
      return point(getCoord(geojson), options.properties);
    case "Polygon":
      var coords: Position[] = [];
      coordEach(geojson, function (coord) {
        coords.push(coord);
      });

      // First, we neutralize the feature (set it around coordinates [0,0]) to prevent rounding errors
      // We take any point to translate all the points around 0
      var centre = centroid(geojson, { properties: options.properties });
      var translation = centre.geometry.coordinates;
      var sx = 0;
      var sy = 0;
      var sArea = 0;
      var i, pi, pj, xi, xj, yi, yj, a;

      var neutralizedPoints = coords.map(function (point) {
        return [point[0] - translation[0], point[1] - translation[1]];
      });

      for (i = 0; i < coords.length - 1; i++) {
        // pi is the current point
        pi = neutralizedPoints[i];
        xi = pi[0];
        yi = pi[1];

        // pj is the next point (pi+1)
        pj = neutralizedPoints[i + 1];
        xj = pj[0];
        yj = pj[1];

        // a is the common factor to compute the signed area and the final coordinates
        a = xi * yj - xj * yi;

        // sArea is the sum used to compute the signed area
        sArea += a;

        // sx and sy are the sums used to compute the final coordinates
        sx += (xi + xj) * a;
        sy += (yi + yj) * a;
      }

      // Shape has no area: fallback on turf.centroid
      if (sArea === 0) {
        return centre;
      } else {
        // Compute the signed area, and factorize 1/6A
        var area = sArea * 0.5;
        var areaFactor = 1 / (6 * area);

        // Compute the final coordinates, adding back the values that have been neutralized
        return point(
          [translation[0] + areaFactor * sx, translation[1] + areaFactor * sy],
          options.properties
        );
      }
    default: {
      const unwrapped = unwrapPoints(geojson);
      const input = unwrapped ?? geojson;
      const hull = convex(input);
      const center =
        hull && (!unwrapped || hasArea(hull.geometry.coordinates[0]))
          ? centerOfMass(hull, options)
          : centroid(input, options);
      if (unwrapped && center.geometry.coordinates[0] > 180) {
        center.geometry.coordinates[0] -= 360;
      }
      return center;
    }
  }
}

// Repeated or collinear points can produce a closed ring. In that case the
// average needs to include the original points, not only the hull vertices.
function hasArea(ring: Position[]): boolean {
  const [x, y] = ring[0];
  for (let i = 2; i < ring.length - 1; i++) {
    const [ax, ay] = ring[i - 1];
    const [bx, by] = ring[i];
    const dx1 = ax - x;
    const dy1 = ay - y;
    const dx2 = bx - x;
    const dy2 = by - y;
    // Adding 360 can round a longitude. Scale the tolerance by the coordinates
    // and the opposite edge components so thin triangles can still have area.
    const scale =
      (Math.abs(dy1) + Math.abs(dy2)) *
        Math.max(Math.abs(x), Math.abs(ax), Math.abs(bx)) +
      (Math.abs(dx1) + Math.abs(dx2)) *
        Math.max(Math.abs(y), Math.abs(ay), Math.abs(by));
    if (Math.abs(dx1 * dy2 - dy1 * dx2) > Number.EPSILON * scale) return true;
  }
  return false;
}

function unwrapPoints(geojson: AllGeoJSON): MultiPoint | undefined {
  let east = Infinity;
  let west = -Infinity;
  const valid = geomEach(geojson, (geometry) => {
    if (!geometry) return;
    if (geometry.type !== "Point" && geometry.type !== "MultiPoint")
      return false;
    return coordEach(geometry, ([lon, lat]) => {
      if (Math.abs(lon) > 180 || Math.abs(lat) > 90) return false;
      if (lon < 0) west = Math.max(west, lon);
      else east = Math.min(east, lon);
    });
  });

  // A gap wider than 180° around Greenwich leaves a unique shorter interval
  // across the antimeridian. A one-sided set leaves one of the bounds infinite.
  const gap = east - west;
  if (valid === false || !Number.isFinite(gap) || gap <= 180) return;

  const coordinates: Position[] = [];
  coordEach(geojson, ([lon, lat]) => {
    coordinates.push([lon < 0 ? lon + 360 : lon, lat]);
  });
  return { type: "MultiPoint", coordinates };
}

export { centerOfMass };
export default centerOfMass;
