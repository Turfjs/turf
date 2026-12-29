import { glob } from "glob";
import path from "path";
import { fileURLToPath } from "url";
import test from "tape";
import { loadJsonFileSync } from "load-json-file";
import shapely from "boolean-shapely";
import { booleanDisjoint as disjoint } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("turf-boolean-disjoint", (t) => {
  // True Fixtures
  glob
    .sync(path.join(__dirname, "test", "true", "**", "*.geojson"))
    .forEach((filepath) => {
      const name = path.parse(filepath).name;
      const geojson: GeoJSON.FeatureCollection = loadJsonFileSync(filepath);
      const feature1 = geojson.features[0];
      const feature2 = geojson.features[1];
      const result = disjoint(feature1, feature2);

      if (process.env.SHAPELY)
        shapely
          .disjoint(feature1, feature2)
          .then((result) => t.true(result, "[true] shapely - " + name));
      t.true(result, "[true] " + name);
    });
  // False Fixtures
  glob
    .sync(path.join(__dirname, "test", "false", "**", "*.geojson"))
    .forEach((filepath) => {
      const name = path.parse(filepath).name;
      const geojson: GeoJSON.FeatureCollection = loadJsonFileSync(filepath);
      const feature1 = geojson.features[0];
      const feature2 = geojson.features[1];
      const result = disjoint(feature1, feature2);

      if (process.env.SHAPELY)
        shapely
          .disjoint(feature1, feature2)
          .then((result) => t.false(result, "[false] shapely - " + name));
      t.false(result, "[false] " + name);
    });
  t.end();
});

test("polygon bounds can rule out an intersection only across a gap", (t) => {
  function box(x: number, y: number, w: number, h: number): GeoJSON.Polygon {
    return {
      type: "Polygon",
      coordinates: [
        [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
          [x, y],
        ],
      ],
    };
  }

  const horizontal = box(1, 1, 4, 2);
  t.true(disjoint(horizontal, box(6, 1, 1, 1)), "separated east-west");
  t.true(disjoint(box(1, 4, 1, 1), horizontal), "separated north-south");
  // Both contacts occur after the initial containment probes.
  t.false(disjoint(horizontal, box(0, 3, 6, 1)), "shared edge");
  const corner = box(0, 0, 1, 1);
  corner.coordinates[0].splice(1, 0, [0.2, 0], [0.4, 0], [0.6, 0], [0.8, 0]);
  t.false(disjoint(horizontal, corner), "shared corner");

  // The edges cross, but neither polygon contains a vertex of the other.
  const vertical = box(2, 0, 1, 4);
  vertical.bbox = [10, 10, 11, 11];
  horizontal.bbox = [10, 10, 11, 11];
  t.false(disjoint(vertical, horizontal), "stale geometry bbox");
  for (const position of vertical.coordinates[0]) position.push(0);
  for (const position of horizontal.coordinates[0]) position.push(0);
  vertical.bbox = [2, 0, 0, 3, 4, 0];
  horizontal.bbox = [1, 1, 0, 5, 3, 0];
  t.false(disjoint(vertical, horizontal), "six-element geometry bbox");
  t.false(disjoint(horizontal, vertical), "stored bbox on the other polygon");

  const unclosed = box(6, 6, 1, 1);
  unclosed.coordinates[0].splice(4, 1, [6, 6.75], [6, 6.5], [6.1, 6.1]);
  t.throws(
    () => disjoint(box(0, 0, 1, 1), unclosed),
    /First and last coordinates/,
    "separation does not hide an unclosed ring"
  );
  t.end();
});

test("turf-boolean-disjoin with ignoreSelfIntersections option", (t) => {
  const selfIntersectingLineString: GeoJSON.Feature<GeoJSON.LineString> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates: [
        [1, 1],
        [2, 2],
        [1, 2],
        [2, 1],
      ],
    },
  };

  const nonIntersectingLineString: GeoJSON.Feature<GeoJSON.LineString> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates: [
        [0, 1],
        [0, 0],
      ],
    },
  };

  const intersectingLineString: GeoJSON.Feature<GeoJSON.LineString> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates: [
        [0, 1],
        [4, 2],
      ],
    },
  };

  const intersectingPolygon: GeoJSON.Feature<GeoJSON.Polygon> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [1.5, 1],
          [2, 1.5],

          [3, 0.5],
          [1.5, 1],
        ],
      ],
    },
  };

  const nonIntersectingPolygon: GeoJSON.Feature<GeoJSON.Polygon> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [0.5, 0],
          [1, 0.5],

          [2, -0.5],
          [0.5, 0],
        ],
      ],
    },
  };

  const selfIntersectingPolygon: GeoJSON.Feature<GeoJSON.Polygon> = {
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [
        [
          [1.5, 1],
          [2, 1.5],

          [3, 0.5],
          [-1, 3],
          [1.5, 1],
        ],
      ],
    },
  };

  // Test with ignoringSelfIntersections = true (default behavior)
  let result = disjoint(selfIntersectingLineString, nonIntersectingLineString);
  t.true(
    result,
    "[true] " +
      "selfIntersectingLineString-LineString (ignoreSelfIntersections=true)"
  );
  result = disjoint(selfIntersectingLineString, intersectingLineString);
  t.false(
    result,
    "[false] " +
      "selfIntersectingLineString-LineString (ignoreSelfIntersections=true)"
  );
  result = disjoint(selfIntersectingLineString, intersectingPolygon);
  t.false(
    result,
    "[false] " +
      "selfIntersectingLineString-Polygon (ignoreSelfIntersections=true)"
  );
  result = disjoint(selfIntersectingLineString, nonIntersectingPolygon);
  t.true(
    result,
    "[true] " +
      "selfIntersectingLineString-Polygon (ignoreSelfIntersections=true)"
  );
  result = disjoint(selfIntersectingPolygon, nonIntersectingPolygon);
  t.true(
    result,
    "[true] " + "selfIntersectingPolygon-Polygon (ignoreSelfIntersections=true)"
  );

  // Test with ignoringSelfIntersections option set to false
  result = disjoint(selfIntersectingLineString, nonIntersectingLineString, {
    ignoreSelfIntersections: false,
  });
  t.false(
    result,
    "[false] " +
      "selfIntersectingLineString-LineString (ignoreSelfIntersections=false)"
  );
  result = disjoint(selfIntersectingLineString, intersectingLineString, {
    ignoreSelfIntersections: false,
  });
  t.false(
    result,
    "[false] " +
      "selfIntersectingLineString-LineString (ignoreSelfIntersections=false)"
  );
  result = disjoint(selfIntersectingLineString, intersectingPolygon, {
    ignoreSelfIntersections: false,
  });
  t.false(
    result,
    "[false] " +
      "selfIntersectingLineString-Polygon (ignoreSelfIntersections=false)"
  );
  result = disjoint(selfIntersectingLineString, nonIntersectingPolygon, {
    ignoreSelfIntersections: false,
  });
  t.false(
    result,
    "[false] " +
      "selfIntersectingLineString-Polygon (ignoreSelfIntersections=false)"
  );
  result = disjoint(selfIntersectingPolygon, nonIntersectingPolygon, {
    ignoreSelfIntersections: false,
  });
  t.false(
    result,
    "[false] " +
      "selfIntersectingPolygon-Polygon (ignoreSelfIntersections=false)"
  );

  const distant: GeoJSON.Polygon = {
    type: "Polygon",
    coordinates: [
      [
        [10, 10],
        [11, 10],
        [11, 11],
        [10, 10],
      ],
    ],
  };
  t.true(disjoint(selfIntersectingPolygon, distant));
  t.false(
    disjoint(selfIntersectingPolygon, distant, {
      ignoreSelfIntersections: false,
    }),
    "self-intersections still count when the other polygon is far away"
  );

  t.end();
});
