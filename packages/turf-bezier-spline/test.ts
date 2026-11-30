import fs from "fs";
import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { featureCollection } from "@turf/helpers";
import { bezierSpline } from "./index.js";
import { Spline } from "./lib/spline.js";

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

test("turf-bezier-spline", (t) => {
  fixtures.forEach((fixture) => {
    const filename = fixture.filename;
    const name = fixture.name;
    const geojson = fixture.geojson;
    const spline = colorize(bezierSpline(geojson));
    const results = featureCollection([spline, geojson]);

    if (process.env.REGEN)
      writeJsonFileSync(directories.out + filename, results);
    t.deepEquals(results, loadJsonFileSync(directories.out + filename), name);
  });
  t.end();
});

test("Spline.pos clamps out-of-range time to spline endpoints (#1567)", (t) => {
  const points = [
    { x: 0, y: 0, z: 0 },
    { x: 10, y: 10, z: 0 },
    { x: 20, y: 0, z: 0 },
  ];
  const start = points[0];
  const end = points[points.length - 1];

  const spline = new Spline({ points, duration: 100 });
  t.deepEquals(spline.pos(-10), start, "t < 0 clamps to start point");
  t.deepEquals(spline.pos(0), start, "t === 0 returns start point");
  t.deepEquals(spline.pos(100), end, "t === duration returns end point");
  t.deepEquals(spline.pos(101), end, "t > duration clamps to end point");
  t.deepEquals(spline.pos(200), end, "t >> duration clamps to end point");

  const delayedSpline = new Spline({ points, duration: 100 });
  delayedSpline.delay = 50;
  t.deepEquals(
    delayedSpline.pos(40),
    start,
    "time < delay clamps to start point"
  );
  t.deepEquals(
    delayedSpline.pos(150),
    end,
    "time === delay + duration returns end point"
  );
  t.deepEquals(
    delayedSpline.pos(151),
    end,
    "time > delay + duration clamps to end point"
  );

  const unitSpline = new Spline({ points, duration: 1 });
  t.deepEquals(unitSpline.pos(1), end, "duration === 1 at t === 1 returns end");
  t.deepEquals(
    unitSpline.pos(2),
    end,
    "duration === 1 at t > 1 clamps to end point instead of start point"
  );

  const subUnitSpline = new Spline({ points, duration: 0.5 });
  t.deepEquals(
    subUnitSpline.pos(0.5),
    end,
    "duration < 1 at t === duration returns end"
  );
  t.deepEquals(
    subUnitSpline.pos(1),
    end,
    "duration < 1 at t > duration clamps to end point without throwing"
  );

  t.end();
});

function colorize(feature, color, width) {
  color = color || "#F00";
  width = width || 6;
  feature.properties = {
    stroke: color,
    fill: color,
    "stroke-width": width,
    "fill-opacity": 0.1,
  };
  return feature;
}
