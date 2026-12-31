import { glob } from "glob";
import path from "path";
import { fileURLToPath } from "url";
import test from "tape";
import { loadJsonFileSync } from "load-json-file";
import { multiPolygon, point, polygon } from "@turf/helpers";
import booleanJSTS from "boolean-jsts";
import shapely from "boolean-shapely";
import { booleanContains as contains } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("turf-boolean-contains", (t) => {
  // True Fixtures
  glob
    .sync(path.join(__dirname, "test", "true", "**", "*.geojson"))
    .forEach((filepath) => {
      const name = path.parse(filepath).name;
      const geojson = loadJsonFileSync(filepath);
      const feature1 = geojson.features[0];
      const feature2 = geojson.features[1];
      const result = contains(feature1, feature2);

      if (process.env.JSTS)
        t.true(
          booleanJSTS("contains", feature1, feature2),
          "[true] JSTS - " + name
        );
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
      const result = contains(feature1, feature2);

      if (process.env.JSTS)
        t.false(
          booleanJSTS("contains", feature1, feature2),
          "[false] JSTS - " + name
        );
      if (process.env.SHAPELY)
        shapely
          .contains(feature1, feature2)
          .then((result) => t.false(result, "[false] shapely - " + name));
      t.false(result, "[false] " + name);
    });
  t.end();
});

test("turf-boolean-contains -- Geometry Objects", (t) => {
  const pt1 = point([0, 0]);
  const pt2 = point([0, 0]);

  t.assert(contains(pt1.geometry, pt2.geometry));
  t.end();
});

test("turf-boolean-contains -- polygon holes (#2595)", (t) => {
  const box = (x1: number, y1: number, x2: number, y2: number) => [
    [x1, y1],
    [x2, y1],
    [x2, y2],
    [x1, y2],
    [x1, y1],
  ];
  const shell = box(0, 0, 10, 10);
  const hole = box(4, 4, 6, 6).reverse();
  const inner = box(2, 2, 8, 8);
  const donut = polygon([shell, hole]);

  t.false(contains(donut, polygon([inner])), "covers the entire hole");
  t.false(
    contains(multiPolygon([[shell, hole]]), polygon([hole.slice().reverse()])),
    "shares the hole boundary but fills its interior"
  );
  t.true(contains(donut, polygon([inner, hole])), "preserves the same hole");
  t.true(
    contains(donut, polygon([box(2, 4, 4, 6)])),
    "shares just one edge with the hole"
  );

  // The center of this U-shaped hole's bounding box lies outside it.
  const concave = [
    [2, 2],
    [2, 8],
    [3, 8],
    [3, 3],
    [7, 3],
    [7, 8],
    [8, 8],
    [8, 2],
    [2, 2],
  ];
  t.false(
    contains(
      polygon([shell, hole, concave]),
      polygon([concave.slice().reverse()])
    ),
    "fills a second, concave hole"
  );
  t.end();
});
