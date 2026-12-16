import fs from "fs";
import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { truncate } from "@turf/truncate";
import { featureCollection, lineString } from "@turf/helpers";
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

test("turf-line-offset - A closed line can start at any corner", (t) => {
  // The short edge is exactly as long as the offset. Both ends must be
  // joined using the original segment, even when one join reaches its end.
  const corners = [
    [0, 0],
    [1, 0],
    [1, 4],
    [-4, 4],
    [-4, -3],
    [0, -3],
  ];
  const inset = [
    [-1, 1],
    [0, 1],
    [0, 3],
    [-3, 3],
    [-3, -2],
    [-1, -2],
  ];
  for (let i = 0; i < corners.length; i++) {
    const ring = [...corners.slice(i), ...corners.slice(0, i + 1)];
    const expected = [...inset.slice(i), ...inset.slice(0, i + 1)];
    t.deepEqual(
      lineOffset(lineString(ring), -1, { units: "degrees" }).geometry
        .coordinates,
      expected,
      `starting at corner ${i}`
    );
    const reversed = lineOffset(lineString(ring.slice().reverse()), 1, {
      units: "degrees",
    });
    t.deepEqual(
      reversed.geometry.coordinates,
      expected.slice().reverse(),
      `reverse ${i}`
    );
  }
  t.end();
});

test("turf-line-offset - A closed line starting on a straight edge", (t) => {
  // The first and last segments follow the same diagonal. Rounding the
  // shifted endpoints can make them appear to cross far from the split.
  const line = lineString([
    [1, 1],
    [4, 4],
    [0, 4],
    [0, 0],
    [1, 1],
  ]);
  const offset = lineOffset(line, 1, { units: "degrees" });
  const coords = truncate(offset, { precision: 4 }).geometry.coordinates;
  t.deepEqual(coords[0], [1.7071, 0.2929], "shift the split along its normal");
  t.deepEqual(coords[4], coords[0], "the line stays closed");
  t.end();
});

test("turf-line-offset - Joins on an open line with a short segment", (t) => {
  // The first join reaches the end of the shifted vertical segment.
  // The second join still needs its direction. The open ends stay free.
  const line = lineString([
    [-4, 0],
    [0, 0],
    [0, 1],
    [4, 1],
  ]);
  const offset = lineOffset(line, -1, { units: "degrees" });
  t.deepEqual(
    offset.geometry.coordinates,
    [
      [-4, 1],
      [-1, 1],
      [-1, 2],
      [4, 2],
    ],
    "both joins use the vertical segment"
  );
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
