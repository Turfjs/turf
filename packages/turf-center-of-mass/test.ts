import path from "path";
import { fileURLToPath } from "url";
import test from "tape";
import { glob } from "glob";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { featureEach } from "@turf/meta";
import {
  point,
  multiPoint,
  lineString,
  polygon,
  featureCollection,
} from "@turf/helpers";
import { centerOfMass } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const directories = {
  in: path.join(__dirname, "test", "in") + path.sep,
  out: path.join(__dirname, "test", "out") + path.sep,
};

const fixtures = glob.sync(directories.in + "*.geojson").map((input) => {
  const base = path.parse(input).base;
  return {
    name: path.parse(input).name,
    filename: base,
    geojson: loadJsonFileSync(input),
    out: directories.out + base,
  };
});

test("center of mass", (t) => {
  fixtures.forEach((fixture) => {
    const name = fixture.name;
    const out = fixture.out;
    const geojson = fixture.geojson;
    const centered = centerOfMass(geojson, { "marker-symbol": "circle" });
    const result = featureCollection([centered]);
    featureEach(geojson, (feature) => result.features.push(feature));

    if (process.env.REGEN) writeJsonFileSync(out, result);
    t.deepEqual(result, loadJsonFileSync(out), name);
  });
  t.end();
});

test("center of mass -- Geometry Support", (t) => {
  const line = lineString([
    [0, 0],
    [1, 1],
  ]);
  const poly = polygon([
    [
      [0, 0],
      [3, 3],
      [-5, -5],
      [0, 0],
    ],
  ]);

  t.deepEqual(
    centerOfMass(poly.geometry),
    centerOfMass(poly),
    "polygon geometry/feature should be equal"
  );
  t.deepEqual(
    centerOfMass(line.geometry),
    centerOfMass(line),
    "lineString geometry/feature should be equal"
  );
  t.end();
});

test("center of mass -- no area", (t) => {
  const poly = polygon([
    [
      [0, 0],
      [0, 0],
      [0, 0],
      [0, 0],
    ],
  ]);
  const pt = centerOfMass(poly);
  t.deepEqual(pt, point([0, 0]), "polygon has no area");
  t.end();
});

test("center of mass -- point", (t) => {
  const p = point([0, 0]);
  const pt = centerOfMass(p);
  t.deepEqual(pt, point([0, 0]), "point returns pt");
  t.end();
});

test("center of mass -- point geom", (t) => {
  const geomPoint = { type: "Point", coordinates: [0, 0] };
  const pt = centerOfMass(geomPoint);
  t.deepEqual(pt, point([0, 0]), "point geom returns pt");
  t.end();
});

test("center of mass -- points across the antimeridian", (t) => {
  const points = featureCollection([point([179, 0]), point([-177, 0])]);
  const original = structuredClone(points);
  const properties = { name: "center" };
  t.deepEqual(
    centerOfMass(points, { properties }),
    point([-179, 0], properties),
    "two points use the short longitude interval"
  );
  t.deepEqual(points, original, "input coordinates are unchanged");

  // The extra point is inside the hull when the longitudes are continuous.
  const rectangle = multiPoint([
    [178, 0],
    [-176, 0],
    [-176, 6],
    [178, 6],
    [179, 1],
  ]);
  t.deepEqual(
    centerOfMass(rectangle.geometry),
    point([-179, 3]),
    "compute the hull after unwrapping the points"
  );
  const repeated = multiPoint([
    [179.9, 1.1],
    [-179.9, 70.1],
    [-179.9, 70.1],
    [179.9, 1.1],
  ]);
  const [lon, lat] = centerOfMass(repeated).geometry.coordinates;
  t.ok(
    Math.abs(Math.abs(lon) - 180) < 1e-10 && Math.abs(lat - 35.6) < 1e-10,
    "keep all points in the average when the hull has zero area"
  );
  const line = multiPoint([
    [174.5, 2.6],
    [177.5, 0.8],
    [180, -0.7],
    [-178.5, -1.6],
    [-177, -2.5],
  ]);
  const [x, y] = centerOfMass(line).geometry.coordinates;
  t.ok(
    Math.abs(x - 179.3) < 1e-10 && Math.abs(y + 0.28) < 1e-10,
    "rounding after unwrapping does not turn a straight line into a polygon"
  );
  t.end();
});

test("center of mass -- ambiguous or non-point inputs", (t) => {
  t.deepEqual(
    centerOfMass(
      multiPoint([
        [-90, 4],
        [90, 6],
      ])
    ),
    point([0, 5]),
    "a 180 degree separation has no shorter direction"
  );
  t.deepEqual(
    centerOfMass(
      multiPoint([
        [-170, 0],
        [0, 12],
        [170, 0],
      ])
    ),
    point([0, 4]),
    "a wide point set has no single short interval"
  );
  t.deepEqual(
    centerOfMass(
      lineString([
        [179, 0],
        [-177, 0],
      ])
    ),
    point([1, 0]),
    "line segments retain their planar interpretation"
  );
  t.end();
});

test("center of mass -- properties", (t) => {
  const line = lineString([
    [0, 0],
    [1, 1],
  ]);
  const pt = centerOfMass(line, { properties: { foo: "bar" } });
  t.equal(pt.properties.foo, "bar", "translate properties");
  t.end();
});
