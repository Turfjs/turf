import RBush from "rbush";
import { bbox } from "@turf/bbox";
import type {
  Feature,
  FeatureCollection,
  Polygon,
  MultiPolygon,
  MultiPoint,
  Point,
  GeoJsonProperties,
  Position,
} from "geojson";
import { booleanPointInPolygon as pointInPolygon } from "@turf/boolean-point-in-polygon";
import { featureCollection, multiPoint } from "@turf/helpers";
import { geomEach, featureEach } from "@turf/meta";

/**
 * Finds {@link Points} or {@link MultiPoint} coordinate positions that fall within {@link (Multi)Polygon(s)}.
 *
 * @function
 * @param {Feature|FeatureCollection<Point|MultiPoint>} points Point(s) or MultiPoint(s) as input search
 * @param {FeatureCollection|Geometry|Feature<Polygon|MultiPolygon>} polygons (Multi)Polygon(s) to check if points are within
 * @returns {FeatureCollection<Point|MultiPoint>} Point(s) or MultiPoint(s) with positions that land within at least one polygon.  The geometry type will match what was passsed in
 * @example
 * var points = turf.points([
 *     [-46.6318, -23.5523],
 *     [-46.6246, -23.5325],
 *     [-46.6062, -23.5513],
 *     [-46.663, -23.554],
 *     [-46.643, -23.557]
 * ]);
 *
 * var searchWithin = turf.polygon([[
 *     [-46.653,-23.543],
 *     [-46.634,-23.5346],
 *     [-46.613,-23.543],
 *     [-46.614,-23.559],
 *     [-46.631,-23.567],
 *     [-46.653,-23.560],
 *     [-46.653,-23.543]
 * ]]);
 *
 * var ptsWithin = turf.pointsWithinPolygon(points, searchWithin);
 *
 * //addToMap
 * var addToMap = [points, searchWithin, ptsWithin]
 * turf.featureEach(ptsWithin, function (currentFeature) {
 *   currentFeature.properties['marker-size'] = 'large';
 *   currentFeature.properties['marker-color'] = '#000';
 * });
 */
function pointsWithinPolygon<
  G extends Polygon | MultiPolygon,
  P extends GeoJsonProperties,
>(
  points:
    Feature<Point | MultiPoint, P> | FeatureCollection<Point | MultiPoint, P>,
  polygons: Feature<G> | FeatureCollection<G> | G
): FeatureCollection<Point | MultiPoint, P> {
  const results: Feature<Point | MultiPoint, P>[] = [];
  // A single position cannot amortize a second pass over polygon coordinates.
  const single =
    points.type === "Feature"
      ? points
      : points.features.length === 1
        ? points.features[0]
        : undefined;
  if (single?.geometry.type === "Point") {
    const position = single.geometry.coordinates;
    geomEach(polygons, (geometry) => {
      if (pointInPolygon(position, geometry)) {
        results.push(single);
        return false;
      }
    });
    return featureCollection(results);
  }

  const entries: Entry[] = [];
  geomEach(polygons, (geometry) => {
    const [minX, minY, maxX, maxY] = bbox(geometry, { recompute: true });
    entries.push({ minX, minY, maxX, maxY, geometry });
  });

  // Bulk loading only pays off when there are enough polygons and queries.
  const index =
    entries.length >= 16 &&
    points.type === "FeatureCollection" &&
    points.features.length >= 16
      ? new RBush<Entry>().load(entries)
      : undefined;

  featureEach(points, (point) => {
    if (point.geometry.type === "Point") {
      const position = point.geometry.coordinates;
      const [x, y] = position;
      const candidates = index
        ? index.search({ minX: x, maxX: x, minY: y, maxY: y })
        : entries;
      for (const entry of candidates) {
        if (contains(entry, position)) {
          results.push(point);
          break;
        }
      }
    } else if (point.geometry.type === "MultiPoint") {
      // Keep polygon order and repeated matches for overlapping polygons.
      const pointsWithin: Position[] = [];
      for (const entry of entries) {
        for (const position of point.geometry.coordinates) {
          if (contains(entry, position)) pointsWithin.push(position);
        }
      }
      if (pointsWithin.length) {
        results.push(
          multiPoint(pointsWithin, point.properties) as Feature<MultiPoint, P>
        );
      }
    } else {
      throw new Error("Input geometry must be a Point or MultiPoint");
    }
  });
  return featureCollection(results);
}

interface Entry {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  geometry: Polygon | MultiPolygon;
}

function contains(entry: Entry, position: Position) {
  const [x, y] = position;
  return (
    x >= entry.minX &&
    x <= entry.maxX &&
    y >= entry.minY &&
    y <= entry.maxY &&
    pointInPolygon(position, entry.geometry)
  );
}

export { pointsWithinPolygon };
export default pointsWithinPolygon;
