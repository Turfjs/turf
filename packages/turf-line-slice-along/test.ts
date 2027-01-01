import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { along } from "@turf/along";
import { distance } from "@turf/distance";
import { length } from "@turf/length";
import { lineSliceAlong } from "./index.js";
import { Feature, LineString } from "geojson";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

var line1: Feature<LineString> = loadJsonFileSync(
  path.join(__dirname, "test", "fixtures", "line1.geojson")
);
var route1: Feature<LineString> = loadJsonFileSync(
  path.join(__dirname, "test", "fixtures", "route1.geojson")
);
var route2: Feature<LineString> = loadJsonFileSync(
  path.join(__dirname, "test", "fixtures", "route2.geojson")
);

test("turf-line-slice-along -- line1", function (t) {
  var start = 500;
  var stop = 750;
  var options = { units: "miles" } as const;

  var start_point = along(line1, start, options);
  var end_point = along(line1, stop, options);
  var sliced = lineSliceAlong(line1, start, stop, options);
  t.equal(sliced.type, "Feature");
  t.equal(sliced.geometry.type, "LineString");
  t.deepEqual(sliced.geometry.coordinates[0], start_point.geometry.coordinates);
  t.deepEqual(
    sliced.geometry.coordinates[sliced.geometry.coordinates.length - 1],
    end_point.geometry.coordinates
  );
  t.end();
});

test("turf-line-slice-along -- line1 overshoot", function (t) {
  var start = 500;
  var stop = 1500;
  var options = { units: "miles" } as const;

  var start_point = along(line1, start, options);
  var end_point = along(line1, stop, options);
  var sliced = lineSliceAlong(line1, start, stop, options);
  t.equal(sliced.type, "Feature");
  t.equal(sliced.geometry.type, "LineString");
  t.deepEqual(sliced.geometry.coordinates[0], start_point.geometry.coordinates);
  t.deepEqual(
    sliced.geometry.coordinates[sliced.geometry.coordinates.length - 1],
    end_point.geometry.coordinates
  );
  t.end();
});

test("turf-line-slice-along -- route1", function (t) {
  var start = 500;
  var stop = 750;
  var options = { units: "miles" } as const;

  var start_point = along(route1, start, options);
  var end_point = along(route1, stop, options);
  var sliced = lineSliceAlong(route1, start, stop, options);
  t.equal(sliced.type, "Feature");
  t.equal(sliced.geometry.type, "LineString");
  t.deepEqual(sliced.geometry.coordinates[0], start_point.geometry.coordinates);
  t.deepEqual(
    sliced.geometry.coordinates[sliced.geometry.coordinates.length - 1],
    end_point.geometry.coordinates
  );
  t.end();
});

test("turf-line-slice-along -- route2", function (t) {
  var start = 25;
  var stop = 50;
  var options = { units: "miles" } as const;

  var start_point = along(route2, start, options);
  var end_point = along(route2, stop, options);
  var sliced = lineSliceAlong(route2, start, stop, options);
  t.equal(sliced.type, "Feature");
  t.equal(sliced.geometry.type, "LineString");
  t.deepEqual(sliced.geometry.coordinates[0], start_point.geometry.coordinates);
  t.deepEqual(
    sliced.geometry.coordinates[sliced.geometry.coordinates.length - 1],
    end_point.geometry.coordinates
  );
  t.end();
});

test("turf-line-slice-along -- start longer than line length", function (t) {
  var start = 500000;
  var stop = 800000;
  var options = { units: "miles" } as const;

  t.throws(
    () => lineSliceAlong(line1, start, stop, options),
    "Start position is beyond line"
  );
  t.end();
});

test("turf-line-slice-along -- equal distances at a vertex", function (t) {
  const [first, second] = line1.geometry.coordinates;
  const offset = distance(first, second);

  t.deepEqual(lineSliceAlong(line1, 0, 0).geometry.coordinates, [first, first]);
  t.deepEqual(
    lineSliceAlong(line1.geometry, offset, offset).geometry.coordinates,
    [second, second]
  );
  t.end();
});

test("turf-line-slice-along -- start equal to line length", function (t) {
  var options = { units: "miles" } as const;
  var start = length(line1, options);
  var stop = start + 100;

  var start_point = along(line1, start, options);
  var end_point = along(line1, stop, options);
  var sliced = lineSliceAlong(line1, start, stop, options);

  t.equal(sliced.type, "Feature");
  t.equal(sliced.geometry.type, "LineString");
  t.deepEqual(sliced.geometry.coordinates[0], start_point.geometry.coordinates);
  t.deepEqual(
    sliced.geometry.coordinates[sliced.geometry.coordinates.length - 1],
    end_point.geometry.coordinates
  );
  t.end();
});
