import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import Benchmark from "benchmark";
import { multiLineString } from "@turf/helpers";
import { polygonize } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const directory = path.join(__dirname, "test", "in") + path.sep;
const fixtures = fs.readdirSync(directory).map((filename) => {
  return {
    name: path.parse(filename).name,
    geojson: loadJsonFileSync(directory + filename),
  };
});

/**
 * Single Process Benchmark
 *
 * complex: 37.120ms
 * cutedge: 0.858ms
 * dangle: 0.289ms
 * two-polygons: 0.784ms
 */
for (const { name, geojson } of fixtures) {
  console.time(name);
  polygonize(geojson);
  console.timeEnd(name);
}

/**
 * Benchmark Results
 *
 * complex x 54.67 ops/sec ±9.63% (47 runs sampled)
 * cutedge x 5,413 ops/sec ±2.20% (84 runs sampled)
 * dangle x 9,175 ops/sec ±4.44% (83 runs sampled)
 * two-polygons x 16,323 ops/sec ±1.39% (91 runs sampled)
 */
const suite = new Benchmark.Suite("turf-polygonize");

// Separate and deeply nested components exercise different sweep workloads.
// Construct the inputs outside of the measured calls.
for (const nested of [false, true]) {
  const size = 1000;
  const rings = Array.from({ length: size }, (_, i) => {
    const x = nested ? i : 2 * i;
    const y = nested ? i : 0;
    const side = nested ? 2 * (size - i) : 1;
    return [
      [x, y],
      [x + side, y],
      [x + side, y + side],
      [x, y + side],
      [x, y],
    ];
  });
  const lines = multiLineString(rings);
  suite.add(nested ? "nested rings" : "separate rings", () =>
    polygonize(lines)
  );
}
for (const { name, geojson } of fixtures) {
  suite.add(name, () => polygonize(geojson));
}

suite.on("cycle", (e) => console.log(String(e.target))).run();
