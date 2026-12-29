import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import test from "tape";
import { loadJsonFileSync } from "load-json-file";
import { featureCollection, point, points as makePoints } from "@turf/helpers";
import { tin } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const points = loadJsonFileSync(path.join(__dirname, "test", "Points.json"));

test("tin - closely spaced points", (t) => {
  const d = 1e-7;
  const triangle = makePoints([
    [0, 0],
    [d, 0],
    [0, d],
  ]);
  const line = makePoints([
    [0, 0],
    [d, d],
    [2 * d, 2 * d],
  ]);
  t.equal(tin(triangle).features.length, 1, "keeps a small triangle");
  t.equal(tin(line).features.length, 0, "skips collinear points");
  t.end();
});

test("tin - retains a short edge next to a long one", (t) => {
  for (const scale of [1, 2 ** -24, 128]) {
    const triangle = makePoints([
      [0, 0],
      [0, scale * 2 ** -37],
      [scale, 0],
    ]);
    t.equal(tin(triangle).features.length, 1, `scale ${scale}`);
  }
  t.end();
});

test("tin - a repeated XY must not add overlapping faces", (t) => {
  const d = 2 ** -21;
  const xy = [
    [0, 2 * d],
    [0, 0],
    [2 * d, 2 * d],
    [3 * d, d],
  ];
  const expected = tin(makePoints(xy));
  t.equal(expected.features.length, 2);
  t.deepEqual(
    tin(makePoints([...xy, [0, 2 * d, 9]])),
    expected,
    "a discarded Z does not turn 2D vertices into 3D vertices"
  );

  for (const [first, last] of [
    [0, 0],
    [0, 4],
    [4, 0],
  ]) {
    const vertices = xy.map(([x, y], i) => {
      const z = i === 0 ? first : i;
      return point([x, y, z], { elevation: 4 - z });
    });
    const unique = featureCollection(vertices);
    const repeated = featureCollection([
      ...vertices,
      point([0, 2 * d, last], { elevation: 4 - last }),
    ]);
    const before = structuredClone(repeated);
    t.deepEqual(tin(repeated), tin(unique), "keep the first Z coordinate");
    t.deepEqual(
      tin(repeated, "elevation"),
      tin(unique, "elevation"),
      "keep the first elevation property"
    );
    t.deepEqual(repeated, before, "do not change input points");
  }
  t.end();
});

test("tin - z property", (t) => {
  const expected = loadJsonFileSync(path.join(__dirname, "test", "Tin.json"));
  const tinned = tin(points, "elevation");
  t.equal(tinned.features[0].geometry.type, "Polygon");
  t.equal(tinned.features.length, 24);
  t.deepEqual(tinned, expected, "tinned polygons match");
  if (process.env.REGEN) {
    fs.writeFileSync(
      path.join(__dirname, "test", "Tin.json"),
      JSON.stringify(tinned, null, 2)
    );
  }
  t.end();
});

test("tin - z coordinate", (t) => {
  const expected = loadJsonFileSync(path.join(__dirname, "test", "Tin-z.json"));
  const tinned = tin(points);
  t.equal(tinned.features[0].geometry.type, "Polygon");
  t.equal(tinned.features.length, 24);
  t.deepEqual(tinned, expected, "tinned polygons match");
  if (process.env.REGEN) {
    fs.writeFileSync(
      path.join(__dirname, "test", "Tin-z.json"),
      JSON.stringify(tinned, null, 2)
    );
  }
  t.end();
});
