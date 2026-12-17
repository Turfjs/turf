import type {
  Polygon,
  MultiPolygon,
  Feature,
  FeatureCollection,
  LineString,
} from "geojson";
import { bbox } from "@turf/bbox";
import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import { flattenEach } from "@turf/meta";
import { getCoord } from "@turf/invariant";
import {
  Coord,
  Units,
  lineString,
  isObject,
  featureCollection,
  polygon,
  lengthToRadians,
} from "@turf/helpers";
import { visibility } from "./lib/visibility.js";
import { route } from "./lib/route.js";

/**
 * Approximates the shortest {@link LineString|path} from {@link Point|start} to {@link Point|end} without colliding with
 * Polygon or MultiPolygon obstacles.
 *
 * Uses a local longitude/latitude grid and tests straight GeoJSON segments
 * against every obstacle boundary, including holes. Touching is blocked.
 * A coarser resolution can miss narrow passages. Split geometries crossing
 * the antimeridian before routing.
 *
 * @throws {Error} if an endpoint is blocked or no route is found on the grid
 * @function
 * @param {Coord} start point
 * @param {Coord} end point
 * @param {Object} [options={}] optional parameters
 * @param {Polygon|MultiPolygon|Feature<Polygon|MultiPolygon>|FeatureCollection<Polygon|MultiPolygon>} [options.obstacles] areas which path cannot travel
 * @param {Units} [options.units='kilometers'] unit in which grid spacing will be expressed in; Supports all valid Turf {@link https://turfjs.org/docs/api/types/Units Units}.
 * @param {number} [options.resolution=100] approximate grid spacing
 * @returns {Feature<LineString>} route between start and end
 * @example
 * var start = [-5, -6];
 * var end = [9, -6];
 * var options = {
 *   obstacles: turf.polygon([[[0, -7], [5, -7], [5, -3], [0, -3], [0, -7]]]).geometry
 * };
 *
 * var path = turf.shortestPath(start, end, options);
 *
 * //addToMap
 * var addToMap = [start, end, options.obstacles, path];
 */
function shortestPath(
  start: Coord,
  end: Coord,
  options: {
    obstacles?:
      | Polygon
      | MultiPolygon
      | Feature<Polygon | MultiPolygon>
      | FeatureCollection<Polygon | MultiPolygon>;
    units?: Units;
    resolution?: number;
  } = {}
): Feature<LineString> {
  if (!isObject(options)) throw new Error("options is invalid");
  if (!start) throw new Error("start is required");
  if (!end) throw new Error("end is required");
  const { resolution = 100, obstacles } = options;
  if (!Number.isFinite(resolution) || resolution <= 0)
    throw new Error("options.resolution must be a number, greater than 0");

  const from = getCoord(start);
  const to = getCoord(end);
  if (!obstacles) return lineString([from, to]);

  // Normalise without mutating the caller or trusting cached bounding boxes.
  const polygons = featureCollection<Polygon>([]);
  flattenEach(obstacles, ({ geometry }) => {
    if (geometry?.type !== "Polygon") throw new Error("invalid obstacles");
    const obstacle = polygon(geometry.coordinates);
    if (
      booleanPointInPolygon(from, obstacle) ||
      booleanPointInPolygon(to, obstacle)
    ) {
      throw new Error("Start or end is inside or on an obstacle");
    }
    polygons.features.push(obstacle);
  });

  const visible = visibility(polygons);
  if (visible(from, to)) return lineString([from, to]);
  const step = (lengthToRadians(resolution, options.units) * 180) / Math.PI;
  return lineString(
    route(from, to, bbox(polygons, { recompute: true }), step, visible)
  );
}

export { shortestPath };
export default shortestPath;
