import { Feature, FeatureCollection, Polygon } from "geojson";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import test from "tape";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { featureEach } from "@turf/meta";
import { featureCollection, polygon } from "@turf/helpers";
import { kinks } from "@turf/kinks";
import { unkinkPolygon } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const directories = {
  in: path.join(__dirname, "test", "in") + path.sep,
  out: path.join(__dirname, "test", "out") + path.sep,
};

const fixtures = fs.readdirSync(directories.in).map((filename) => {
  const geojson: FeatureCollection<Polygon> | Feature<Polygon> =
    loadJsonFileSync(directories.in + filename);
  return { filename, geojson };
});

test("unkink-polygon", (t) => {
  for (const { filename, geojson } of fixtures) {
    const unkinked = unkinkPolygon(geojson);

    // Detect if kinks exists
    featureEach(unkinked, (feature) => {
      // Throw Error when Issue #1094 is fixed
      if (kinks(feature).features.length) t.skip(filename + " has kinks");
    });

    colorize(unkinked);
    if (process.env.REGEN)
      writeJsonFileSync(directories.out + filename, unkinked);

    const expected = loadJsonFileSync(directories.out + filename);
    t.deepEquals(unkinked, expected, path.parse(filename).name);
  }
  t.end();
});

test("unkink-polygon preserves interior rings of a simple polygon", (t) => {
  const shell = [
    [0, 0],
    [20, 0],
    [20, 20],
    [0, 20],
    [0, 0],
  ];
  const hole = [
    [2, 2],
    [2, 6],
    [6, 6],
    [6, 2],
    [2, 2],
  ];
  const otherHole = [
    [12, 12],
    [12, 16],
    [16, 16],
    [16, 12],
    [12, 12],
  ];
  for (const innerRing of [hole, hole.slice().reverse()]) {
    const feature = polygon([shell, innerRing, otherHole], { name: "parcel" });
    const { features } = unkinkPolygon(feature);
    t.deepEqual(
      features.map((item) => item.geometry.coordinates.length),
      [3],
      "one polygon with an outer ring and two holes"
    );
    t.deepEqual(features, [feature]);
  }
  t.end();
});

test("issue #2504", (t) => {
  // fill coords with a circle with an arbitrary number of points
  const coords = [];
  const points = 1000000;
  for (let i = 0; i < points; i++) {
    const theta = (i / points) * (2 * Math.PI);
    coords.push([Math.sin(theta), Math.cos(theta)]);
  }
  coords.push(coords[0]);

  try {
    unkinkPolygon({ type: "Polygon", coordinates: [coords] });
    t.pass(
      "large number of coordinates in a single ring should not cause an error"
    );
  } catch (e: any) {
    t.fail(e);
  }

  t.end();
});

test("unkink-polygon -- throws", (t) => {
  var array = [1, 2, 3, 4, 5];
  for (const value in array) {
    t.true(value !== "isUnique", "isUnique");
    t.true(value !== "getUnique", "getUnique");
  }
  // @ts-expect-error intentional non-existent function
  t.throws(() => Array.isUnique(), "isUnique()");
  // @ts-expect-error intentional non-existent function
  t.throws(() => Array.getUnique(), "getUnique()");
  t.end();
});

function colorize(
  features: FeatureCollection,
  colors = ["#F00", "#00F", "#0F0", "#F0F", "#FFF"],
  width = 6
) {
  const results: Feature[] = [];
  featureEach(features, (feature, index) => {
    const color = colors[index % colors.length];
    feature.properties = Object.assign(
      {
        stroke: color,
        fill: color,
        "stroke-width": width,
        "fill-opacity": 0.5,
      },
      feature.properties
    );
    results.push(feature);
  });
  return featureCollection(results);
}
