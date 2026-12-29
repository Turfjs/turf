import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import test from "tape";
import { loadJsonFileSync } from "load-json-file";
import { points as makePoints } from "@turf/helpers";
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
