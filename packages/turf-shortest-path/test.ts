import fs from "fs";
import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { truncate } from "@turf/truncate";
import { booleanDisjoint } from "@turf/boolean-disjoint";
import { featureCollection, point, polygon, multiPolygon } from "@turf/helpers";
import { getCoord } from "@turf/invariant";
import { featureEach } from "@turf/meta";
import { shortestPath } from "./index.js";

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

test("turf-shortest-path", (t) => {
  for (const { filename, name, geojson } of fixtures) {
    // First two features from Collection are Start & End Points
    const start = geojson.features.shift();
    const end = geojson.features.shift();
    // Any remaining features from Collection are obstacles
    const obstacles = geojson;
    const options = geojson.properties;
    options.obstacles = obstacles;

    const route = shortestPath(start, end, options);
    for (const obstacle of obstacles.features) {
      t.ok(booleanDisjoint(route, obstacle), name + " avoids each obstacle");
    }
    const path = truncate(route);
    path.properties["stroke"] = "#F00";
    path.properties["stroke-width"] = 5;

    const results = featureCollection([]);
    if (obstacles) {
      featureEach(obstacles, (obstacle) => {
        results.features.push(obstacle);
      });
    }
    results.features.push(point(getCoord(start), start.properties));
    results.features.push(point(getCoord(end), end.properties));
    results.features.push(path);

    if (process.env.REGEN)
      writeJsonFileSync(directories.out + filename, results);
    t.deepEqual(results, loadJsonFileSync(directories.out + filename), name);
  }
  t.end();
});

test("turf-shortest-path -- with polygon feature as obstacle", (t) => {
  const filename = "simple.json";
  const geojson = loadJsonFileSync(directories.in + filename);

  const start = geojson.features.shift();
  const end = geojson.features.shift();
  const obstacle = geojson.features.shift();

  const path = truncate(
    shortestPath(start, end, {
      ...geojson.properties,
      obstacles: obstacle,
    })
  );
  path.properties["stroke"] = "#F00";
  path.properties["stroke-width"] = 5;

  const results = featureCollection([]);
  results.features.push(obstacle);
  results.features.push(point(getCoord(start), start.properties));
  results.features.push(point(getCoord(end), end.properties));
  results.features.push(path);

  t.deepEqual(results, loadJsonFileSync(directories.out + filename), "simple");
  t.end();
});

test("thin barriers between grid points (#1211)", (t) => {
  const barrier = polygon([
    [
      [0.49, -0.12],
      [0.51, -0.12],
      [0.51, 0.12],
      [0.49, 0.12],
      [0.49, -0.12],
    ],
  ]);
  const obstacles = featureCollection([barrier]);
  Object.freeze(obstacles.features);
  for (const resolution of [5, 10, 20, 30, 50]) {
    const route = shortestPath([0, 0], [1, 0], { resolution, obstacles });
    const coords = route.geometry.coordinates;
    t.deepEqual(coords[0], [0, 0]);
    t.deepEqual(coords[coords.length - 1], [1, 0]);
    t.ok(
      booleanDisjoint(route, barrier),
      "no crossing at " + resolution + " km"
    );
  }
  t.end();
});

test("clear segments, boundary contact and blocked endpoints", (t) => {
  const obstacles = polygon([
    [
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
      [0, 0],
    ],
  ]);
  const options = { obstacles, resolution: 20 };
  t.deepEqual(shortestPath([-1, -1], [3, -1], options).geometry.coordinates, [
    [-1, -1],
    [3, -1],
  ]);
  for (const end of [
    [3, 0],
    [1, -1],
  ]) {
    const start = end[1] === 0 ? [-1, 0] : [-1, 1];
    const route = shortestPath(start, end, options);
    t.ok(
      route.geometry.coordinates.length > 2,
      "a shared edge or corner blocks visibility"
    );
    t.ok(booleanDisjoint(route, obstacles));
  }
  t.throws(() => shortestPath([1, 1], [3, 1], options), /inside or on/);
  t.throws(() => shortestPath([-1, 1], [0, 1], options), /inside or on/);
  for (const resolution of [0, -1, NaN, Infinity]) {
    t.throws(
      () => shortestPath([-1, 1], [3, 1], { obstacles, resolution }),
      /resolution/
    );
  }
  t.end();
});

test("travel within a hole is possible but escape across the shell is not", (t) => {
  const obstacles = polygon([
    [
      [0, 0],
      [4, 0],
      [4, 4],
      [0, 4],
      [0, 0],
    ],
    [
      [1, 1],
      [1, 3],
      [3, 3],
      [3, 1],
      [1, 1],
    ],
  ]);
  const options = { obstacles, resolution: 25 };
  t.deepEqual(shortestPath([2, 2], [2.5, 2], options).geometry.coordinates, [
    [2, 2],
    [2.5, 2],
  ]);
  t.throws(() => shortestPath([2, 2], [5, 2], options), /No path found/);
  t.end();
});

test("MultiPolygon parts and equivalent grid units", (t) => {
  const obstacles = multiPolygon([
    [
      [
        [0, 0],
        [1, 0],
        [1, 2],
        [0, 2],
        [0, 0],
      ],
    ],
    [
      [
        [2, 1],
        [3, 1],
        [3, 3],
        [2, 3],
        [2, 1],
      ],
    ],
  ]);
  const a = shortestPath([-1, 1], [4, 2], { obstacles, resolution: 10 });
  const b = shortestPath([-1, 1], [4, 2], {
    obstacles: obstacles.geometry,
    resolution: 10000,
    units: "meters",
  });
  t.deepEqual(truncate(a), truncate(b));
  for (const part of obstacles.geometry.coordinates)
    t.ok(booleanDisjoint(a, polygon(part)));
  t.end();
});
