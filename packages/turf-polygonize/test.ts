import fs from "fs";
import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { featureEach } from "@turf/meta";
import {
  featureCollection,
  lineString,
  multiLineString,
  point,
} from "@turf/helpers";
import { polygonize } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const directories = {
  in: path.join(__dirname, "test", "in") + path.sep,
  out: path.join(__dirname, "test", "out") + path.sep,
};

const fixtures = fs.readdirSync(directories.in).map((filename) => {
  return {
    filename,
    name: path.parse(filename).name,
    geojson: loadJsonFileSync(directories.in + filename),
  };
});

test("turf-polygonize", (t) => {
  for (const { filename, name, geojson } of fixtures) {
    const polygonized = polygonize(geojson);

    const results = featureCollection([]);
    featureEach(geojson, (feature) => results.features.push(colorize(feature)));
    featureEach(polygonized, (feature) =>
      results.features.push(colorize(feature, "#00F", 3))
    );

    if (process.env.REGEN)
      writeJsonFileSync(directories.out + filename, results);
    t.deepEquals(results, loadJsonFileSync(directories.out + filename), name);
  }
  t.end();
});

test("turf-polygonize -- Geometry Support", (t) => {
  const line = lineString([
    [0, 0],
    [1, 1],
    [5, 2],
    [0, 0],
  ]);

  t.assert(polygonize(line.geometry), "line geometry");
  t.end();
});

test("turf-polygonize -- throws", (t) => {
  t.throws(() => polygonize(point([0, 0])), /LineString/);
  t.end();
});

test("turf-polygonize -- input mutation", (t) => {
  const lines = featureCollection([
    lineString([
      [0, 0],
      [1, 1],
    ]),
    lineString([
      [1, 1],
      [-1, -1],
    ]),
    lineString([
      [-1, -1],
      [0, 0],
    ]),
  ]);
  const linesBefore = JSON.parse(JSON.stringify(lines));
  polygonize(lines);

  t.deepEquals(lines, linesBefore, "input does not mutate");
  t.end();
});

test("turf-polygonize -- duplicate segment", (t) => {
  const lines = featureCollection([
    lineString([
      [0, 0],
      [1, 0],
    ]),
    lineString([
      [1, 0],
      [1, 1],
    ]),
    lineString([
      [1, 1],
      [0, 1],
    ]),
    lineString([
      [0, 1],
      [0, 0],
    ]),
    // Duplicate boundary segment should not prevent polygonization.
    lineString([
      [0, 0],
      [1, 0],
    ]),
  ]);

  const polygonized = polygonize(lines);
  t.equal(
    polygonized.features.length,
    1,
    "returns one polygon for closed ring with duplicate edge"
  );
  t.end();
});

function colorize(feature, color = "#F00", width = 6) {
  feature.properties["fill"] = color;
  feature.properties["fill-opacity"] = 0.3;
  feature.properties["stroke"] = color;
  feature.properties["stroke-width"] = width;
  return feature;
}

function square(x: number, y: number, size: number) {
  return [
    [x, y],
    [x + size, y],
    [x + size, y + size],
    [x, y + size],
    [x, y],
  ];
}

// Compare Cartesian areas rather than assuming a ring's first coordinate.
function signedArea(ring: number[][]) {
  let twice = 0;
  for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1],
      b = ring[i];
    twice += a[0] * b[1] - a[1] * b[0];
  }
  return twice / 2;
}

function faces(lines: number[][][]) {
  return polygonize(multiLineString(lines)).features.map(
    (f) => f.geometry.coordinates
  );
}

test("nested boundaries belong to the immediately surrounding face (#2403)", (t) => {
  const rings = [square(0, 0, 100), square(25, 25, 50), square(40, 40, 20)];
  const expected = [[-10000, 2500], [-2500, 400], [-400]];
  for (const input of [
    rings,
    [rings[2], rings[0], rings[1]].map((r) => r.slice().reverse()),
  ]) {
    const areas = faces(input)
      .map((face) => face.map(signedArea))
      .sort((a, b) => a[0] - b[0]);
    t.deepEqual(
      areas,
      expected,
      "one clockwise shell per face with counterclockwise holes"
    );
  }
  t.end();
});

test("shared boundaries and islands inside adjacent faces", (t) => {
  const left = square(0, 0, 10);
  const right = square(10, 0, 10);
  const result = faces([right, left, square(2, 2, 2), square(12, 2, 3)]);
  t.equal(result.length, 4);
  for (const face of result) {
    if (signedArea(face[0]) !== -100) continue;
    const inLeft = face[0].some((p) => p[0] === 0);
    t.deepEqual(face.map(signedArea), [-100, inLeft ? 4 : 9]);
  }
  t.end();
});

test("a concave shell excludes a component in its open notch", (t) => {
  const u = [
    [0, 0],
    [9, 0],
    [9, 9],
    [6, 9],
    [6, 3],
    [3, 3],
    [3, 9],
    [0, 9],
    [0, 0],
  ];
  const result = faces([u, square(4, 4, 1), square(1, 4, 1)]);
  t.equal(result.length, 3);
  const outer = result.find((face) => face.length === 2)!;
  t.ok(
    outer[1].every((p) => p[0] < 3),
    "only the interior ring cuts a hole"
  );
  t.end();
});

test("walks split at cut vertices and discard bridges", (t) => {
  const outer = square(0, 0, 12),
    a = square(2, 2, 3),
    b = square(5, 5, 3);
  for (const lines of [
    [outer, a, b],
    [
      outer,
      a,
      b,
      [
        [0, 0],
        [1, 1],
        [2, 2],
      ],
    ],
  ]) {
    const result = faces(lines);
    t.equal(result.length, 3);
    const enclosing = result.find((face) => face.length === 3)!;
    t.deepEqual(enclosing.map(signedArea), [-144, 9, 9]);
    t.ok(
      result.every((face) => face.every((ring) => ring.length === 5)),
      "no repeated junctions"
    );
  }
  t.end();
});

test("a vertex shared by shell and hole does not splice the rings", (t) => {
  const inner = [
    [0, 0],
    [3, 1],
    [1, 3],
    [0, 0],
  ];
  const result = faces([square(0, 0, 5), inner]);
  t.deepEqual(
    result.map((face) => face.map(signedArea)).sort((a, b) => a[0] - b[0]),
    [[-25, 4], [-4]]
  );
  t.end();
});

test("sweep resolves exterior faces through intervening components", (t) => {
  const box = square(0, 0, 20);
  const lines = [
    box,
    square(2, 2, 8),
    square(5, 12, 2),
    square(10, 15, 1),
    [
      [1, 11],
      [17, 11],
    ],
  ];
  const result = faces(lines);
  t.equal(result.length, 4);
  const outer = result.find((face) => face.length === 4)!;
  t.deepEqual(
    outer.map(signedArea).sort((a, b) => a - b),
    [-400, 1, 4, 64]
  );
  t.end();
});

test("zero-length and reversed duplicate edges add no faces", (t) => {
  const box = square(0, 0, 2);
  const result = faces([
    box,
    box.slice().reverse(),
    [
      [0, 0],
      [0, 0],
      [2, 0],
    ],
  ]);
  t.deepEqual(
    result.map((face) => face.map(signedArea)),
    [[-4]]
  );
  t.deepEqual(
    faces([
      [
        [0, 0],
        [0, 0],
      ],
    ]),
    []
  );
  t.end();
});

test("long open linework does not use the call stack", (t) => {
  const chain = Array.from({ length: 25000 }, (_, i) => [i, 0]);
  t.deepEqual(faces([chain]), []);
  t.end();
});

test("deep nesting assigns each hole to its nearest shell", (t) => {
  const n = 1000;
  const rings = Array.from({ length: n }, (_, i) => square(i, i, 2 * (n - i)));
  const result = faces(rings);
  t.equal(result.length, n);
  t.equal(result.filter((f) => f.length === 1).length, 1);
  t.ok(
    result.every(([shell, hole]) => {
      const side = Math.sqrt(-signedArea(shell));
      return side === 2 ? !hole : signedArea(hole) === (side - 2) ** 2;
    }),
    "each successive ring cuts just the next larger square"
  );
  t.end();
});
