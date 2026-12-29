import fs from "fs";
import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { truncate } from "@turf/truncate";
import {
  degreesToRadians,
  featureCollection,
  lineString,
  radiansToLength,
} from "@turf/helpers";
import { lineOffset } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const directories = {
  in: path.join(__dirname, "test", "in") + path.sep,
  out: path.join(__dirname, "test", "out") + path.sep,
};

let fixtures = fs.readdirSync(directories.in).map((filename) => {
  return {
    filename,
    name: path.parse(filename).name,
    geojson: loadJsonFileSync(directories.in + filename),
  };
});
// fixtures = fixtures.filter(fixture => fixture.name === 'polygon');

test("turf-line-offset", (t) => {
  fixtures.forEach((fixture) => {
    const name = fixture.name;
    const geojson = fixture.geojson as any;
    const properties = geojson.properties || {};
    const distance = properties.distance || 50;
    const units = properties.units;

    const output = truncate(lineOffset(geojson, distance, { units: units }), {
      precision: 4,
    });
    output.properties!.stroke = "#00F";
    const results = featureCollection([output, geojson]);

    if (process.env.REGEN)
      writeJsonFileSync(directories.out + name + ".geojson", results);
    t.deepEqual(
      results,
      loadJsonFileSync(directories.out + name + ".geojson"),
      name
    );
  });
  t.end();
});

function haversineKm(from: number[], to: number[]) {
  const dLat = degreesToRadians(to[1] - from[1]);
  const dLon = degreesToRadians(to[0] - from[0]);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(degreesToRadians(from[1])) *
      Math.cos(degreesToRadians(to[1])) *
      Math.sin(dLon / 2) ** 2;
  return radiansToLength(2 * Math.asin(Math.sqrt(a)));
}

test("turf-line-offset - distance and direction (#1838)", (t) => {
  function checkOffset(
    name: string,
    start: number[],
    end: number[],
    offset = 1
  ) {
    const line = lineString([start, end]);
    const parallel = lineOffset(line, offset).geometry.coordinates;
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    line.geometry.coordinates.forEach((point, i) => {
      const km = haversineKm(point, parallel[i]);
      t.ok(
        Math.abs(km - Math.abs(offset)) < 0.01,
        `${name} endpoint ${i} is ${km} km away`
      );
      // Positive offsets are to the right of the directed segment.
      const cross =
        dx * (parallel[i][1] - point[1]) - dy * (parallel[i][0] - point[0]);
      t.ok(cross * offset < 0, `${name} endpoint ${i} is on the correct side`);
    });
  }

  checkOffset("Brussels", [4.35, 50.845], [4.347, 50.85]);
  checkOffset("Brussels negative", [4.35, 50.845], [4.347, 50.85], -1);
  checkOffset("north at 60°N", [10, 60], [10, 60.01]);
  checkOffset("east at 60°N", [10, 60], [10.02, 60]);
  checkOffset("north at equator", [0, 0], [0, 0.01]);
  t.end();
});

test("turf-line-offset - nearly parallel segments", (t) => {
  for (const coords of [
    [
      [10, 50],
      [10.001, 50.001],
      [10.002, 50.002],
    ],
    [
      [4.35, 50.85],
      [4.351, 50.852],
      [4.352, 50.854],
    ],
    [
      [10, 50],
      [10.1, 50.1],
      [10.20001, 50.2],
    ],
  ]) {
    const output = lineOffset(lineString(coords), 10, { units: "meters" });
    coords.forEach((point, i) => {
      const meters = haversineKm(point, output.geometry.coordinates[i]) * 1000;
      t.ok(Math.abs(meters - 10) <= 0.1, `vertex ${i} is ${meters} m away`);
    });
  }
  t.end();
});

test("turf-line-offset - degenerate and polar segments", (t) => {
  for (const coords of [
    [
      [10, 60],
      [10, 60],
    ],
    [
      [10, 90],
      [20, 90],
    ],
  ]) {
    t.deepEqual(lineOffset(lineString(coords), 1).geometry.coordinates, coords);
  }
  t.end();
});

test("turf-line-offset - Throws Errors", (t) => {
  const line = lineString([
    [10, 10],
    [0, 0],
  ]);
  t.throws(() => (lineOffset as any)(), /geojson is required/);
  t.throws(() => (lineOffset as any)(line), /distance is required/);
  t.end();
});

test("turf-line-offset - Support Geometry Objects", (t) => {
  const line = lineString([
    [10, 10],
    [0, 0],
  ]);
  t.ok(lineOffset(line.geometry, 10), "Geometry Object");
  t.end();
});

test("turf-line-offset - Prevent Input Mutation", (t) => {
  const line = lineString([
    [10, 10],
    [0, 0],
  ]);
  const before = JSON.parse(JSON.stringify(line));
  lineOffset(line.geometry, 10);

  t.deepEqual(line, before, "input does not mutate");
  t.end();
});
