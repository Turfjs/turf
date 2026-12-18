import { glob } from "glob";
import path from "path";
import { fileURLToPath } from "url";
import test from "tape";
import { loadJsonFileSync } from "load-json-file";
import shapely from "boolean-shapely";
import {
  point,
  multiPoint,
  lineString,
  polygon,
  multiLineString,
  multiPolygon,
} from "@turf/helpers";
import { booleanOverlap as overlap } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("turf-boolean-overlap", (t) => {
  // True Fixtures
  glob
    .sync(path.join(__dirname, "test", "true", "**", "*.geojson"))
    .forEach((filepath) => {
      const name = path.parse(filepath).name;
      const geojson = loadJsonFileSync(filepath);
      const feature1 = geojson.features[0];
      const feature2 = geojson.features[1];
      const result = overlap(feature1, feature2);

      if (process.env.SHAPELY)
        shapely
          .contains(feature1, feature2)
          .then((result) => t.true(result, "[true] shapely - " + name));
      t.true(result, "[true] " + name);
    });
  // False Fixtures
  glob
    .sync(path.join(__dirname, "test", "false", "**", "*.geojson"))
    .forEach((filepath) => {
      const name = path.parse(filepath).name;
      const geojson = loadJsonFileSync(filepath);
      const feature1 = geojson.features[0];
      const feature2 = geojson.features[1];
      const result = overlap(feature1, feature2);

      if (process.env.SHAPELY)
        shapely
          .contains(feature1, feature2)
          .then((result) => t.false(result, "[false] shapely - " + name));
      t.false(result, "[false] " + name);
    });
  t.end();
});

const pt = point([9, 50]);
const line1 = lineString([
  [7, 50],
  [8, 50],
  [9, 50],
]);
const line2 = lineString([
  [8, 50],
  [9, 50],
  [10, 50],
]);
const poly1 = polygon([
  [
    [8.5, 50],
    [9.5, 50],
    [9.5, 49],
    [8.5, 49],
    [8.5, 50],
  ],
]);
const poly2 = polygon([
  [
    [8, 50],
    [9, 50],
    [9, 49],
    [8, 49],
    [8, 50],
  ],
]);
const poly3 = polygon([
  [
    [10, 50],
    [10.5, 50],
    [10.5, 49],
    [10, 49],
    [10, 50],
  ],
]);
const multiline1 = multiLineString([
  [
    [7, 50],
    [8, 50],
    [9, 50],
  ],
]);
const multipoly1 = multiPolygon([
  [
    [
      [8.5, 50],
      [9.5, 50],
      [9.5, 49],
      [8.5, 49],
      [8.5, 50],
    ],
  ],
]);

test("turf-boolean-overlap -- geometries", (t) => {
  t.true(overlap(line1.geometry, line2.geometry), "[true] LineString geometry");
  t.true(overlap(poly1.geometry, poly2.geometry), "[true] Polygon geometry");
  t.false(overlap(poly1.geometry, poly3.geometry), "[false] Polygon geometry");
  t.end();
});

test("turf-boolean-overlap -- containment is not overlap", (t) => {
  const onAxis = (...xs: number[]) => xs.map((x) => [x, 0]);
  const points = multiPoint(onAxis(1, 2));
  const morePoints = multiPoint(onAxis(0, 1, 2, 3));
  t.false(overlap(points, morePoints), "point subset");
  t.false(overlap(morePoints, points), "point superset");
  t.false(overlap(points, multiPoint(onAxis(2, 1, 1))), "same set");
  t.true(overlap(points, multiPoint(onAxis(2, 3))), "partial point overlap");

  const inner = lineString(onAxis(1, 2));
  const outer = lineString(onAxis(0, 3));
  t.false(overlap(inner, outer), "line subset");
  t.false(overlap(outer, inner), "line superset");
  const split = multiLineString([onAxis(4, 2), onAxis(0, 2)]);
  t.false(overlap(outer, split), "covered by two parts in opposite directions");
  t.false(overlap(split, outer), "covered in reverse order");
  const gap = multiLineString([onAxis(0, 1), onAxis(2, 4)]);
  t.true(overlap(outer, gap), "a gap leaves part of each line uncovered");
  t.true(overlap(outer, lineString(onAxis(2, 4))), "partial segment");
  t.false(overlap(outer, lineString(onAxis(3, 4))), "endpoint only");
  const vertical = lineString([
    [1, -1],
    [1, 1],
  ]);
  t.false(overlap(outer, vertical), "crossing at a single point");
  t.end();
});

test("turf-boolean-overlap -- throws", (t) => {
  // t.throws(() => overlap(null, line1), /feature1 is required/, 'missing feature1');
  // t.throws(() => overlap(line1, null), /feature2 is required/, 'missing feature2');
  t.throws(
    () => overlap(poly1, line1),
    /features must be of the same type/,
    "different types"
  );
  t.throws(
    () => overlap(pt, pt),
    /Point geometry not supported/,
    "geometry not supported"
  );

  t.doesNotThrow(
    () => overlap(line1, multiline1),
    "supports line and multiline comparison"
  );
  t.doesNotThrow(
    () => overlap(poly1, multipoly1),
    "supports polygon and multipolygon comparison"
  );

  t.end();
});
