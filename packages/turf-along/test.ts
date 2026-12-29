import path from "path";
import { fileURLToPath } from "url";
import test from "tape";
import { loadJsonFileSync } from "load-json-file";
import { Units, featureCollection, lineString } from "@turf/helpers";
import { distance } from "@turf/distance";
import { along } from "./index.js";
import { Feature, LineString } from "geojson";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const line: Feature<LineString> = loadJsonFileSync(
  path.join(__dirname, "test", "fixtures", "dc-line.geojson")
);

test("turf-along", (t) => {
  const options: { units: Units } = { units: "miles" };
  const pt1 = along(line, 1, options);
  const [lng, lat] = pt1.geometry.coordinates;
  t.ok(Math.abs(lng + 77.024180261789) < 1e-9);
  t.ok(Math.abs(lat - 38.885338323823) < 1e-9);
  const pt2 = along(line.geometry, 1.2, options);
  const pt3 = along(line, 1.4, options);
  const pt4 = along(line.geometry, 1.6, options);
  const pt5 = along(line, 1.8, options);
  const pt6 = along(line.geometry, 2, options);
  const pt7 = along(line, 100, options);
  const pt8 = along(line.geometry, 0, options);
  const fc = featureCollection([pt1, pt2, pt3, pt4, pt5, pt6, pt7, pt8]);

  fc.features.forEach((f) => {
    t.ok(f);
    t.equal(f.type, "Feature");
    t.equal(f.geometry.type, "Point");
  });
  t.equal(fc.features.length, 8);
  t.equal(fc.features[7].geometry.coordinates[0], pt8.geometry.coordinates[0]);
  t.equal(fc.features[7].geometry.coordinates[1], pt8.geometry.coordinates[1]);

  t.end();
});

test("turf-along normalizes interpolated longitudes (#1763)", (t) => {
  for (const sign of [1, -1]) {
    const start = [-82.461 * sign, 35.3187];
    const end = [144.985 * sign, -37.813];
    const route = lineString([start, end]);
    const result = along(route, 1500);
    const [lng, lat] = result.geometry.coordinates;

    t.ok(Math.abs(lng + 97.3143530482516 * sign) < 1e-9, "wrapped longitude");
    t.ok(Math.abs(lat - 30.179864583771) < 1e-9, "unchanged latitude");
    t.ok(Math.abs(distance(start, result) - 1500) < 1e-9, "distance in km");
  }
  t.end();
});

test("turf-along preserves original waypoints", (t) => {
  const start = [181, 0, 10];
  const middle = [182, 0, 20];
  const end = [183, 0, 30];
  const route = lineString([[...start], [...middle], [...end]]);

  t.deepEqual(along(route, 0).geometry.coordinates, start);
  t.deepEqual(
    along(route, distance(start, middle)).geometry.coordinates,
    middle
  );
  t.deepEqual(along(route, 1000).geometry.coordinates, end);
  t.end();
});
