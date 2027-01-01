import test from "tape";
import { glob } from "glob";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { truncate } from "@turf/truncate";
import { featureEach, coordEach } from "@turf/meta";
import { lineString, featureCollection, point } from "@turf/helpers";
import { center } from "@turf/center";
import { centerMean } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("turf-center-mean", (t) => {
  glob
    .sync(path.join(__dirname, "test", "in", "*.geojson"))
    .forEach((filepath) => {
      const geojson = loadJsonFileSync(filepath);
      const options = geojson.options || {};
      options.properties = { "marker-symbol": "star", "marker-color": "#F00" };
      const centered = truncate(centerMean(geojson, options));

      // Display Results
      const results = featureCollection([]);
      featureEach(geojson, (feature) => results.features.push(feature));
      coordEach(geojson, (coord) =>
        results.features.push(
          lineString([coord, centered.geometry.coordinates], {
            stroke: "#00F",
            "stroke-width": 1,
          })
        )
      );
      // Add @turf/center to compare position
      results.features.push(
        truncate(
          center(geojson, {
            properties: { "marker-symbol": "circle", "marker-color": "#00F" },
          })
        )
      );
      results.features.push(centered);

      const out = filepath.replace(
        path.join("test", "in"),
        path.join("test", "out")
      );
      if (process.env.REGEN) writeJsonFileSync(out, results);
      t.deepEqual(results, loadJsonFileSync(out), path.parse(filepath).name);
    });
  t.end();
});

test("turf-center-mean -- properties", (t) => {
  const line = lineString([
    [0, 0],
    [1, 1],
  ]);
  const pt = centerMean(line, { properties: { foo: "bar" } });
  t.equal(pt.properties.foo, "bar", "translate properties");
  t.end();
});

test("turf-center-mean -- non-numeric weight", (t) => {
  // An empty-string or boolean weight is not a number, so it throws
  // instead of being silently treated as 0 (or 1 for true).
  for (const weight of ["", " ", true, false]) {
    const fc = featureCollection([
      point([0, 0], { weight }),
      point([1, 0], { weight: 1 }),
    ]);
    t.throws(
      () => centerMean(fc, { weight: "weight" }),
      /weight value must be a number/,
      `weight ${JSON.stringify(weight)} throws`
    );
  }

  const weighted = featureCollection([
    point([0, 0], { weight: 1 }),
    point([1, 0], { weight: 3 }),
  ]);
  t.equal(
    centerMean(weighted, { weight: "weight" }).geometry.coordinates[0],
    0.75,
    "numeric weights still work"
  );
  t.end();
});
