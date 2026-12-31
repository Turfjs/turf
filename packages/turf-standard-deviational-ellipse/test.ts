import { Feature, FeatureCollection, Point } from "geojson";
import test from "tape";
import { glob } from "glob";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { featureCollection, point } from "@turf/helpers";
import { standardDeviationalEllipse } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("turf-standard-deviational-ellipse", (t) => {
  glob
    .sync(path.join(__dirname, "test", "in", "*.json"))
    .forEach((filepath) => {
      // Define params
      const { name } = path.parse(filepath);
      const geojson = loadJsonFileSync(filepath) as FeatureCollection<Point> & {
        options: any;
        esriEllipse: any;
      }; // Non-standard FeatureCollection options used for testing.
      const options = geojson.options;
      // Optional: ESRI Polygon in GeoJSON test/in to compare results
      const esriEllipse = geojson.esriEllipse;

      // Colorized results
      const results = featureCollection([
        colorize(standardDeviationalEllipse(geojson, options)),
      ]);
      if (esriEllipse)
        results.features.unshift(colorize(esriEllipse, "#A00", "#A00", 0.5));

      // Save to file
      const out = filepath.replace(
        path.join("test", "in"),
        path.join("test", "out")
      );
      if (process.env.REGEN) writeJsonFileSync(out, results);
      t.deepEqual(results, loadJsonFileSync(out), name);
    });
  t.end();
});

function colorize(
  feature: Feature,
  stroke = "#0A0",
  fill = "#FFF",
  opacity = 0
) {
  const properties = {
    fill,
    stroke,
    "stroke-width": 3,
    "stroke-opacity": 1,
    "fill-opacity": opacity,
  };
  // Make sure feature properties is defined.
  feature.properties = feature.properties ?? {};
  Object.assign(feature.properties, properties);
  return feature;
}

test("standardDeviationalEllipse scales both axes and recounts points", (t) => {
  // A compact grid and one distant point give distinct counts at each size.
  const sample = featureCollection([
    point([-1, -1]),
    point([-1, 0]),
    point([-1, 1]),
    point([0, -1]),
    point([0, 0]),
    point([0, 1]),
    point([1, -1]),
    point([1, 0]),
    point([1, 1]),
    point([7, 7]),
  ]);
  const original = standardDeviationalEllipse(sample);
  const base = original.properties!.standardDeviationalEllipse;
  t.deepEqual(standardDeviationalEllipse(sample, { ellipseSize: 1 }), original);
  t.equal(base.percentageWithinEllipse, 70);

  for (const ellipseSize of [2, 3] as const) {
    const result = standardDeviationalEllipse(sample, { ellipseSize });
    const stats = result.properties!.standardDeviationalEllipse;
    t.equal(stats.semiMajorAxis, base.semiMajorAxis * ellipseSize);
    t.equal(stats.semiMinorAxis, base.semiMinorAxis * ellipseSize);
    t.deepEqual(stats.meanCenterCoordinates, base.meanCenterCoordinates);
    t.equal(stats.angle, base.angle);
    t.equal(stats.percentageWithinEllipse, ellipseSize === 2 ? 90 : 100);
  }
  t.end();
});

test("standardDeviationalEllipse rejects unsupported sizes", (t) => {
  const sample = featureCollection([
    point([0, 0]),
    point([1, 2]),
    point([3, 0]),
  ]);
  for (const ellipseSize of [0, 1.5, 4, "2", null]) {
    t.throws(
      // @ts-expect-error Check invalid options from JavaScript callers.
      () => standardDeviationalEllipse(sample, { ellipseSize }),
      /ellipseSize/
    );
  }
  t.end();
});
