import fs from "fs";
import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { envelope } from "@turf/envelope";
import { truncate } from "@turf/truncate";
import { pointGrid } from "@turf/point-grid";
import { getCoords } from "@turf/invariant";
import { randomPolygon } from "@turf/random";
import { featureCollection, lineString, point } from "@turf/helpers";
import { matrixToGrid } from "./lib/matrix-to-grid.js";
import { isolines } from "./index.js";
import { Feature, FeatureCollection, Point } from "geojson";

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

test("isolines", (t) => {
  fixtures.forEach(({ name, json }) => {
    const options = json.properties || json;
    const { breaks, matrix, cellSize, origin } = options;

    // allow GeoJSON featureCollection or matrix
    let points = json.properties
      ? json
      : matrixToGrid(matrix, origin, cellSize, options);

    // Results
    const results = truncate(isolines(points, breaks, options));

    // Add red line around point data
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

test("isolines - skipping first break, from issue #2129", (t) => {
  const points = pointGrid([0, 10, 20, 30], 100);
  for (var i = 0; i < points.features.length; i++) {
    points.features[i].properties.temperature = Math.random() * 12;
  }

  const breaks = [5, 10];

  const lines = isolines(points, breaks, {
    zProperty: "temperature",
    breaksProperties: [
      { name: "break5", stroke: "#F00" },
      { name: "break10", stroke: "#0F0" },
    ],
  });

  lines.features.push(
    lineString(getCoords(envelope(points))[0], {
      description: "Debug line for testing",
      stroke: "#F00",
      "stroke-width": 1,
    })
  );

  // Make sure an isoline is created for each break, and that its
  // geometry isn't empty.
  t.equal(lines.features[0].properties.name, "break5");
  t.assert(lines.features[0].geometry.coordinates[0].length > 1);
  t.equal(lines.features[1].properties.name, "break10");
  t.assert(lines.features[1].geometry.coordinates[0].length > 1);
  t.end();
});

test("isolines -- throws", (t) => {
  const points = pointGrid([-70.823364, -33.553984, -70.473175, -33.302986], 5);

  t.throws(() => isolines(randomPolygon()), "invalid points");
  t.throws(() => isolines(points), /breaks is required/);
  t.throws(() => isolines(points, "string"), /breaks must be an Array/);
  t.throws(
    () => isolines(points, [1, 2, 3], { commonProperties: "foo" }),
    /commonProperties must be an Object/
  );
  t.throws(
    () => isolines(points, [1, 2, 3], { breaksProperties: "foo" }),
    /breaksProperties must be an Array/
  );

  // Updated tests since Turf 5.0
  t.assert(
    isolines(points, [1, 2, 3], { zProperty: 5 }),
    "zProperty can be a string"
  );
  t.end();
});

test("isolines -- handling properties", (t) => {
  const points = pointGrid([-70.823364, -33.553984, -70.473175, -33.302986], 5);
  const commonProperties = { name: "unknown", source: "foobar" };
  const breaksProperties = [
    { name: "break1" },
    { name: "break2" },
    { name: "break3" },
  ];

  const lines = isolines(points, [1, 2, 3], {
    zProperty: "z",
    commonProperties: commonProperties,
    breaksProperties: breaksProperties,
  });
  t.equal(lines.features[0].properties.name, "break1");
  t.equal(lines.features[0].properties.source, "foobar");
  t.end();
});

test("isolines -- checks for usable grid", (t) => {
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
          coordinates: [1e-10, 1],
        },
      },
    ],
  };
  t.throws(() => {
    isolines(input, [0, 1], { zProperty: "z" });
  });
  t.end();
});

test("isolines -- non-uniform latitude grid (#2466)", (t) => {
  const mercatorYToLat = (tileY: number, z: number) => {
    const n = Math.PI - (2 * Math.PI * tileY) / Math.pow(2, z);
    return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  };

  const z = 3;
  const tx = 1;
  const ty = 3;
  const steps = 16;
  const features: Feature<Point>[] = [];
  const rowLats: number[] = [];

  for (let r = 0; r <= steps; r++) {
    const lat = mercatorYToLat(ty + 1 - r / steps, z);
    rowLats.push(lat);
    for (let c = 0; c <= steps; c++) {
      const lon = ((tx + c / steps) / Math.pow(2, z)) * 360 - 180;
      features.push(point([lon, lat], { temp: r }));
    }
  }

  const lines = isolines(featureCollection(features), [steps / 2], {
    zProperty: "temp",
  });
  const coords = lines.features[0].geometry.coordinates.flat();
  const expectedLat = rowLats[steps / 2];

  t.assert(coords.length > 0, "produces contour coordinates");
  for (const coord of coords) {
    t.assert(
      Math.abs(coord[1] - expectedLat) < 1e-12,
      `contour latitude ${coord[1]} matches row latitude ${expectedLat}`
    );
  }
  t.end();
});

test("isolines -- non-uniform longitude and trapezoidal grids", (t) => {
  // Non-uniform spacing on both axes
  const lons = [0, 1, 5];
  const lats = [0, 1, 5];
  const xRamp = featureCollection(
    lats.flatMap((lat) =>
      lons.map((lon, col) => point([lon, lat], { z: col * 10 }))
    )
  );
  const xLines = isolines(xRamp, [5, 15], { zProperty: "z" });
  const xCoords5 = xLines.features[0].geometry.coordinates.flat();
  const xCoords15 = xLines.features[1].geometry.coordinates.flat();

  t.assert(xCoords5.length > 0, "produces break 5 contour");
  for (const coord of xCoords5) {
    t.assert(
      Math.abs(coord[0] - 0.5) < 1e-12,
      `break 5 longitude ${coord[0]} matches 0.5`
    );
  }
  t.assert(xCoords15.length > 0, "produces break 15 contour");
  for (const coord of xCoords15) {
    t.assert(
      Math.abs(coord[0] - 3) < 1e-12,
      `break 15 longitude ${coord[0]} matches 3`
    );
  }

  // Trapezoidal grid where column longitudes widen at higher latitude
  const trapezoid = featureCollection([
    point([0, 0], { z: 0 }),
    point([1, 0], { z: 10 }),
    point([2, 0], { z: 20 }),
    point([0, 10], { z: 0 }),
    point([2, 10], { z: 10 }),
    point([4, 10], { z: 20 }),
  ]);
  const trapLines = isolines(trapezoid, [10], { zProperty: "z" });
  const trapCoords = trapLines.features[0].geometry.coordinates.flat();
  const southPoint = trapCoords.find((c) => Math.abs(c[1] - 0) < 1e-12);
  const northPoint = trapCoords.find((c) => Math.abs(c[1] - 10) < 1e-12);

  t.assert(southPoint, "has contour vertex on southern edge");
  t.assert(
    southPoint && Math.abs(southPoint[0] - 1) < 1e-12,
    `southern edge longitude ${southPoint?.[0]} matches 1`
  );
  t.assert(northPoint, "has contour vertex on northern edge");
  t.assert(
    northPoint && Math.abs(northPoint[0] - 2) < 1e-12,
    `northern edge longitude ${northPoint?.[0]} matches 2`
  );
  t.end();
});
