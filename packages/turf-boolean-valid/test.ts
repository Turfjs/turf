import { glob } from "glob";
import path from "path";
import { fileURLToPath } from "url";
import test from "tape";
import { loadJsonFileSync } from "load-json-file";
import { booleanValid as isValid } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("turf-boolean-valid", (t) => {
  // True Fixtures
  glob
    .sync(path.join(__dirname, "test", "true", "**", "*.geojson"))
    .forEach((filepath) => {
      const name = path.parse(filepath).name;

      const geojson = loadJsonFileSync(filepath);
      const feature1 = geojson.features[0];
      const result = isValid(feature1);

      // if (process.env.SHAPELY) shapely.contains(feature1).then(result => t.true(result, '[true] shapely - ' + name));
      t.true(result, "[true] " + name);
    });
  // False Fixtures
  glob
    .sync(path.join(__dirname, "test", "false", "**", "*.geojson"))
    .forEach((filepath) => {
      const name = path.parse(filepath).name;
      const geojson = loadJsonFileSync(filepath);
      const feature1 = geojson.features[0];
      const result = isValid(feature1);

      // if (process.env.SHAPELY) shapely.contains(feature1, feature2).then(result => t.false(result, '[false] shapely - ' + name));
      t.false(result, "[false] " + name);
    });
  t.end();
});

test("turf-boolean-valid -- obvious fails", (t) => {
  t.false(isValid({ foo: "bar" }));
  t.end();
});

test("turf-boolean-valid -- MultiPolygon polygons touching at one point #2328", (t) => {
  const multiPolygon = (coordinates: number[][][][]) =>
    ({
      type: "Feature",
      properties: {},
      geometry: { type: "MultiPolygon", coordinates },
    }) as any;

  // Two squares meeting only at the corner point (2, 2). The OGC Simple
  // Feature Specification allows MultiPolygon boundaries to touch at a
  // finite number of points.
  t.true(
    isValid(
      multiPolygon([
        [
          [
            [0, 0],
            [2, 0],
            [2, 2],
            [0, 2],
            [0, 0],
          ],
        ],
        [
          [
            [2, 2],
            [4, 2],
            [4, 4],
            [2, 4],
            [2, 2],
          ],
        ],
      ])
    ),
    "polygons touching at a single point are valid"
  );

  // One polygon nested inside the other: interiors overlap.
  t.false(
    isValid(
      multiPolygon([
        [
          [
            [0, 0],
            [4, 0],
            [4, 4],
            [0, 4],
            [0, 0],
          ],
        ],
        [
          [
            [1, 1],
            [2, 1],
            [2, 2],
            [1, 2],
            [1, 1],
          ],
        ],
      ])
    ),
    "nested polygons are invalid"
  );

  // Inner polygon touching the outer boundary from the inside at one
  // point still overlaps the outer polygon's interior.
  t.false(
    isValid(
      multiPolygon([
        [
          [
            [0, 0],
            [4, 0],
            [4, 4],
            [0, 4],
            [0, 0],
          ],
        ],
        [
          [
            [2, 4],
            [3, 2],
            [1, 2],
            [2, 4],
          ],
        ],
      ])
    ),
    "polygon touching from the inside is invalid"
  );

  // Sharing a whole edge means the boundaries touch at infinitely many
  // points, which is not allowed.
  t.false(
    isValid(
      multiPolygon([
        [
          [
            [0, 0],
            [2, 0],
            [2, 2],
            [0, 2],
            [0, 0],
          ],
        ],
        [
          [
            [2, 0],
            [4, 0],
            [4, 2],
            [2, 2],
            [2, 0],
          ],
        ],
      ])
    ),
    "polygons sharing an edge are invalid"
  );

  t.end();
});

test("turf-boolean-valid -- MultiPolygon parts sharing a piece of an edge", (t) => {
  const rect = (x0: number, y0: number, x1: number, y1: number) => [
    [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
      [x0, y0],
    ],
  ];
  const valid = (...coordinates: number[][][][]) =>
    isValid({ type: "MultiPolygon", coordinates } as any);

  // The polygons share x = 4 for y in [0, 1], so their boundaries touch at
  // infinitely many points even though lineIntersect reports one point.
  t.false(valid(rect(4, 0, 8, 1), rect(0, 0, 4, 2)), "lower ends aligned");
  t.false(valid(rect(0, 0, 4, 2), rect(4, 0, 8, 1)), "same, other order");

  // Share x = 4 for y in [1, 2] with no common vertex.
  t.false(
    valid(
      [
        [
          [4, 1],
          [4, 5],
          [5, 3],
          [4, 1],
        ],
      ],
      [
        [
          [4, 0],
          [4, 2],
          [0, 4],
          [4, 0],
        ],
      ]
    ),
    "triangles, partial overlap"
  );

  // Sharing only a single point is still valid.
  t.true(valid(rect(0, 0, 2, 2), rect(2, 2, 4, 4)), "corner to corner");
  t.true(
    valid(rect(0, 0, 2, 2), [
      [
        [2, 1],
        [4, 0],
        [4, 2],
        [2, 1],
      ],
    ]),
    "corner to edge"
  );
  t.end();
});
