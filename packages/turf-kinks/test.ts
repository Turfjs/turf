import test from "tape";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { featureEach } from "@turf/meta";
import { kinks } from "./index.js";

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

test("turf-kinks", (t) => {
  for (const { name, filename, geojson } of fixtures) {
    const results = kinks(geojson);
    featureEach(geojson, (feature) => results.features.push(feature));

    if (process.env.REGEN)
      writeJsonFileSync(directories.out + filename, results);
    t.deepEqual(results, loadJsonFileSync(directories.out + filename), name);
  }
  t.end();
});

test("turf-kinks -- rings sharing a vertex", (t) => {
  const shell = [
    [0, 0],
    [6, 0],
    [6, 6],
    [0, 6],
    [0, 0],
  ];
  function atCorner(x: number) {
    const ring = [
      [x, 3],
      [3, 2],
      [0, 0],
      [x, 3],
    ];
    const { features } = kinks({ type: "Polygon", coordinates: [shell, ring] });
    return features.some(({ geometry }) => {
      const [lon, lat] = geometry.coordinates;
      return lon === 0 && lat === 0;
    });
  }

  t.notOk(atCorner(2), "a hole touching the shell at its corner");
  t.ok(atCorner(-2), "a ring crossing the shell at the same corner");
  t.end();
});

test("turf-kinks -- directions near the negative x-axis", (t) => {
  const shell = [
    [0, 0],
    [0, 2],
    [-2, 2],
    [-2, 0],
    [0, 0],
  ];
  const corner = (y: number, far: number) => {
    const ring = [
      [0, 0],
      [-1, y],
      [-1, far],
      [0, 0],
    ];
    const { features } = kinks({ type: "Polygon", coordinates: [shell, ring] });
    return features.some(({ geometry }) => {
      const [lon, lat] = geometry.coordinates;
      return lon === 0 && lat === 0;
    });
  };
  t.notOk(corner(1e-16, 1), "distinct rays can round to the same angle");
  t.ok(corner(-0, -1), "signed zero preserves overlapping rays");
  t.end();
});
