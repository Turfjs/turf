import fs from "fs";
import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { envelope } from "@turf/envelope";
import { pointGrid } from "@turf/point-grid";
import { truncate } from "@turf/truncate";
import { getCoords } from "@turf/invariant";
import { featureCollection, lineString, point } from "@turf/helpers";
import { booleanPointInPolygon } from "@turf/boolean-point-in-polygon";
import { randomPolygon } from "@turf/random";
import { matrixToGrid } from "./lib/matrix-to-grid.js";
import { isobands } from "./index.js";
import { FeatureCollection, Point } from "geojson";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const directories = {
  in: path.join(__dirname, "test", "in") + path.sep,
  out: path.join(__dirname, "test", "out") + path.sep,
};

const fixtures = fs.readdirSync(directories.in).map((filename) => {
  return {
    filename,
    name: path.parse(filename).name,
    json: loadJsonFileSync(directories.in + filename),
  };
});

test("isobands", (t) => {
  fixtures.forEach(({ name, json }) => {
    const options = json.properties || json;
    const { breaks, matrix, origin, cellSize } = options;

    // allow GeoJSON featureCollection or matrix
    let points = json.properties
      ? json
      : matrixToGrid(matrix, origin, cellSize, options);

    // Results
    const results = truncate(isobands(points, breaks, options));

    // Add line around point data
    results.features.push(
      lineString(getCoords(envelope(points))[0], {
        description: "Debug line for testing",
        stroke: "#F00",
        "stroke-width": 1,
      })
    );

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

test("isobands - a hole in a band spanning grid row 90", (t) => {
  const grid = featureCollection<Point>([]);
  for (let y = 0; y <= 94; y++) {
    for (let x = 0; x <= 8; x++) {
      const inShell = x >= 1 && x <= 7 && y >= 87 && y <= 93;
      const inHole = x === 4 && y === 88;
      grid.features.push(
        point([x / 10, y / 10], { elevation: inShell && !inHole ? 1 : 0 })
      );
    }
  }

  const band = isobands(grid, [0.5, 1.5]).features[0];
  t.deepEqual(
    band.geometry.coordinates.map((polygon) => polygon.length),
    [2],
    "one polygon with one hole"
  );
  t.ok(booleanPointInPolygon([0.2, 9], band), "the shell is in the band");
  t.notOk(
    booleanPointInPolygon([0.4, 8.8], band),
    "the hole is outside the band"
  );
  t.end();
});

test("isobands - flat data, from issue #1797", (t) => {
  const points = pointGrid(
    [-70.823364, -33.553984, -70.473175, -33.302986],
    5,
    {
      properties: { elevation: 1 },
    }
  );

  const lines = isobands(points, [0, 2]);
  t.assert(lines.features[0].geometry.coordinates[0][0].length > 4);
  t.end();
});

test("isobands -- throws", (t) => {
  const points = pointGrid([-70.823364, -33.553984, -70.473175, -33.302986], 5);

  t.throws(() => isobands(randomPolygon(), [1, 2, 3]), "invalid points");
  t.throws(() => isobands(points, ""), "invalid breaks");
  t.throws(
    () =>
      isobands(points, [1, 2, 3], {
        zProperty: "temp",
        breaksProperties: "hello",
      }),
    "invalid options"
  );

  t.end();
});

test("isobands -- checks for usable grid", (t) => {
  const input: FeatureCollection<Point> = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { z: 0 },
        geometry: {
          type: "Point",
          coordinates: [0, 0],
        },
      },
      {
        type: "Feature",
        properties: { z: 0 },
        geometry: {
          type: "Point",
          coordinates: [0, 1],
        },
      },
      {
        type: "Feature",
        properties: { z: 0 },
        geometry: {
          type: "Point",
          coordinates: [1, 1],
        },
      },
      {
        type: "Feature",
        properties: { z: 0 },
        geometry: {
          type: "Point",
          coordinates: [1e-10, 1], // almost the same lng as the first feature, but different enough to break everything
        },
      },
    ],
  };
  t.throws(() => {
    isobands(input, [0, 1], { zProperty: "z" });
  });
  t.end();
});
