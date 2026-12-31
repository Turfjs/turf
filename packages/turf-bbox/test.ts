import test from "tape";
import {
  point,
  polygon,
  feature,
  lineString,
  multiPolygon,
  multiLineString,
  featureCollection,
} from "@turf/helpers";
import { bbox } from "./index.js";

// Fixtures
const pt = point([102.0, 0.5]);
const line = lineString([
  [102.0, -10.0],
  [103.0, 1.0],
  [104.0, 0.0],
  [130.0, 4.0],
]);
const poly = polygon([
  [
    [101.0, 0.0],
    [101.0, 1.0],
    [100.0, 1.0],
    [100.0, 0.0],
    [101.0, 0.0],
  ],
]);
const multiLine = multiLineString([
  [
    [100.0, 0.0],
    [101.0, 1.0],
  ],
  [
    [102.0, 2.0],
    [103.0, 3.0],
  ],
]);
const multiPoly = multiPolygon([
  [
    [
      [102.0, 2.0],
      [103.0, 2.0],
      [103.0, 3.0],
      [102.0, 3.0],
      [102.0, 2.0],
    ],
  ],
  [
    [
      [100.0, 0.0],
      [101.0, 0.0],
      [101.0, 1.0],
      [100.0, 1.0],
      [100.0, 0.0],
    ],
    [
      [100.2, 0.2],
      [100.8, 0.2],
      [100.8, 0.8],
      [100.2, 0.8],
      [100.2, 0.2],
    ],
  ],
]);
const fc = featureCollection([pt, line, poly, multiLine, multiPoly]);

test("bbox", (t) => {
  // FeatureCollection
  const fcBBox = bbox(fc);
  t.deepEqual(fcBBox, [100, -10, 130, 4], "featureCollection");

  // Point
  const ptBBox = bbox(pt);
  t.deepEqual(ptBBox, [102, 0.5, 102, 0.5], "point");

  // Line
  const lineBBox = bbox(line);
  t.deepEqual(lineBBox, [102, -10, 130, 4], "lineString");

  // Polygon
  const polyExtent = bbox(poly);
  t.deepEqual(polyExtent, [100, 0, 101, 1], "polygon");

  // MultiLineString
  const multiLineBBox = bbox(multiLine);
  t.deepEqual(multiLineBBox, [100, 0, 103, 3], "multiLineString");

  // MultiPolygon
  const multiPolyBBox = bbox(multiPoly);
  t.deepEqual(multiPolyBBox, [100, 0, 103, 3], "multiPolygon");

  t.deepEqual(bbox({ ...pt, bbox: [] }), [], "uses built-in bbox by default");
  t.deepEqual(
    bbox({ ...pt, bbox: [] }, { recompute: true }),
    [102, 0.5, 102, 0.5],
    "recomputes bbox with recompute option"
  );

  t.end();
});

test("bbox -- throws", (t) => {
  t.throws(
    () => bbox({}),
    /Unknown Geometry Type/,
    "unknown geometry type error"
  );
  t.end();
});

test("bbox -- null geometries", (t) => {
  t.deepEqual(bbox(feature(null)), [Infinity, Infinity, -Infinity, -Infinity]);
  t.end();
});

test("bbox -- across the antimeridian", (t) => {
  const split = multiPolygon([
    [
      [
        [170, 0],
        [170, 10],
        [180, 10],
        [180, 0],
        [170, 0],
      ],
    ],
    [
      [
        [-180, 0],
        [-180, 10],
        [-170, 10],
        [-170, 0],
        [-180, 0],
      ],
    ],
  ]);
  const options = { antimeridian: true };
  t.deepEqual(bbox(split), [-180, 0, 180, 10], "unchanged default");
  t.deepEqual(bbox(split, options), [170, 0, -170, 10], "split polygon");

  const fiji = featureCollection([point([177, -20]), point([-178, -16])]);
  const cached = { ...fiji, bbox: bbox(fiji) };
  t.equal(bbox(cached, options), cached.bbox, "preserve an existing bbox");
  t.deepEqual(
    bbox(cached, { ...options, recompute: true }),
    [177, -20, -178, -16],
    "recompute the RFC 7946 section 5.2 example"
  );
  t.deepEqual(
    bbox(
      multiLineString([
        [
          [170, 0],
          [180, 5],
        ],
        [
          [-180, 5],
          [-170, 10],
        ],
      ]),
      options
    ),
    [170, 0, -170, 10],
    "split line"
  );
  t.end();
});

test("bbox -- preserve continuous longitude ranges", (t) => {
  const options = { antimeridian: true };
  const wide = lineString([
    [-170, 0],
    [170, 1],
  ]);
  t.deepEqual(bbox(wide, options), [-170, 0, 170, 1], "uncut line");
  const parts = featureCollection([
    lineString([
      [-170, 0],
      [100, 1],
    ]),
    lineString([
      [-50, 3],
      [0, 2],
    ]),
    lineString([
      [170, -1],
      [180, 0],
    ]),
  ]);
  t.deepEqual(
    bbox(parts, options),
    [170, -1, 100, 3],
    "an inner range does not shrink its enclosing range"
  );
  t.deepEqual(
    bbox(
      featureCollection([point([120, 1]), point([-120, 2]), point([0, 3])]),
      options
    ),
    [-120, 1, 120, 3],
    "prefer the ordinary box on equal spans"
  );
  t.deepEqual(
    bbox(featureCollection([point([181, 0]), point([-10, 1])]), options),
    [-10, 0, 181, 1],
    "do not wrap out-of-range longitudes"
  );
  t.end();
});
