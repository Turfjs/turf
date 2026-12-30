import {
  GeoJsonProperties,
  FeatureCollection,
  LineString,
  MultiLineString,
  MultiPoint,
  MultiPolygon,
  Point,
  Polygon,
} from "geojson";
import { feature, featureCollection } from "@turf/helpers";
import { featureEach } from "@turf/meta";

/**
 * Combines a {@link FeatureCollection} of {@link Point}, {@link MultiPoint}, {@link LineString},
 * {@link MultiLineString}, {@link Polygon}, or {@link MultiPolygon} features
 * into {@link MultiPoint}, {@link MultiLineString}, or {@link MultiPolygon} features.
 *
 * @function
 * @param {FeatureCollection<Point|MultiPoint|LineString|MultiLineString|Polygon|MultiPolygon>} fc a FeatureCollection of Points, MultiPoints, LineStrings, MultiLineStrings, Polygons, or MultiPolygons
 * @returns {FeatureCollection<MultiPoint|MultiLineString|MultiPolygon>} a FeatureCollection of corresponding type to input
 * @example
 * var fc = turf.featureCollection([
 *   turf.point([19.026432, 47.49134]),
 *   turf.point([19.074497, 47.509548])
 * ]);
 *
 * var combined = turf.combine(fc);
 *
 * //addToMap
 * var addToMap = [combined]
 */
function combine(
  fc: FeatureCollection<
    Point | MultiPoint | LineString | MultiLineString | Polygon | MultiPolygon
  >
) {
  var groups = {
    MultiPoint: {
      coordinates: [] as number[][],
      properties: [] as GeoJsonProperties[],
    },
    MultiLineString: {
      coordinates: [] as number[][][],
      properties: [] as GeoJsonProperties[],
    },
    MultiPolygon: {
      coordinates: [] as number[][][][],
      properties: [] as GeoJsonProperties[],
    },
  };

  featureEach(fc, (feature) => {
    switch (feature.geometry?.type) {
      case "Point":
        groups.MultiPoint.coordinates.push(feature.geometry.coordinates);
        groups.MultiPoint.properties.push(feature.properties);
        break;
      case "MultiPoint":
        for (const position of feature.geometry.coordinates) {
          groups.MultiPoint.coordinates.push(position);
        }
        groups.MultiPoint.properties.push(feature.properties);
        break;
      case "LineString":
        groups.MultiLineString.coordinates.push(feature.geometry.coordinates);
        groups.MultiLineString.properties.push(feature.properties);
        break;
      case "MultiLineString":
        for (const line of feature.geometry.coordinates) {
          groups.MultiLineString.coordinates.push(line);
        }
        groups.MultiLineString.properties.push(feature.properties);
        break;
      case "Polygon":
        groups.MultiPolygon.coordinates.push(feature.geometry.coordinates);
        groups.MultiPolygon.properties.push(feature.properties);
        break;
      case "MultiPolygon":
        for (const polygon of feature.geometry.coordinates) {
          groups.MultiPolygon.coordinates.push(polygon);
        }
        groups.MultiPolygon.properties.push(feature.properties);
        break;
      default:
        break;
    }
  });

  return featureCollection(
    (Object.keys(groups) as (keyof typeof groups)[])
      .filter(function (key) {
        return groups[key].coordinates.length;
      })
      .sort()
      .map(function (key) {
        var geometry = { type: key, coordinates: groups[key].coordinates } as
          MultiPoint | MultiLineString | MultiPolygon;
        var properties = { collectedProperties: groups[key].properties };
        return feature(geometry, properties);
      })
  );
}

export { combine };
export default combine;
