import {
  Feature,
  FeatureCollection,
  LineString,
  MultiLineString,
  Polygon,
} from "geojson";
import { featureCollection, polygon } from "@turf/helpers";
import { Graph } from "./lib/Graph.js";
import { flattenEach } from "@turf/meta";
import { featureOf } from "@turf/invariant";
import { traceFaces } from "./lib/faces.js";
import { assignHoles } from "./lib/containment.js";

/**
 * Polygonizes {@link LineString|(Multi)LineString(s)} into {@link Polygons}.
 *
 * Returns one polygon per bounded face. A nested ring forms a hole in the
 * surrounding face and a shell for its own face.
 *
 * Polygonizes a set of lines that represents edges in a planar graph. Edges must be correctly
 * noded, i.e., they must only meet at their endpoints.
 *
 * The implementation correctly handles:
 *
 * - Dangles: edges which have one or both ends which are not incident on another edge endpoint.
 * - Cut Edges (bridges): edges that are connected at both ends but which do not form part of a polygon.
 *
 * @function
 * @param {FeatureCollection|Geometry|Feature<LineString|MultiLineString>} geoJson Lines in order to polygonize
 * @returns {FeatureCollection<Polygon>} Polygons created
 * @throws {Error} if geoJson is invalid.
 */
function polygonize<T extends LineString | MultiLineString>(
  geoJson: Feature<T> | FeatureCollection<T> | T
): FeatureCollection<Polygon> {
  if (!geoJson) throw new Error("No geojson passed");
  const graph = new Graph();
  flattenEach(geoJson, (line) => {
    featureOf(line, "LineString", "polygonize");
    graph.addLine((line.geometry as LineString).coordinates);
  });
  const edges = graph.link();
  const faces = traceFaces(edges);
  assignHoles(edges, faces);
  const polygons: Feature<Polygon>[] = [];
  for (const face of faces) {
    if (face.shell) polygons.push(polygon([face.shell, ...face.holes]));
  }
  return featureCollection(polygons);
}

export { polygonize };
export default polygonize;
