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

test("standardDeviationalEllipse with zero xy covariance", (t) => {
  // Corners of a rectangle have no x/y covariance, so the rotation formula
  // divides by zero. A taller-than-wide distribution used to produce a NaN
  // angle and throw from @turf/ellipse instead of returning an ellipse.
  const taller = standardDeviationalEllipse(
    featureCollection([
      point([0, 0]),
      point([1, 0]),
      point([0, 4]),
      point([1, 4]),
    ])
  );
  const tallerProps = taller.properties!.standardDeviationalEllipse;
  t.equal(tallerProps.angle, 0, "taller rectangle is not rotated");
  t.ok(
    Math.abs(tallerProps.semiMajorAxis - Math.SQRT1_2) < 1e-12,
    "taller rectangle x axis"
  );
  t.ok(
    Math.abs(tallerProps.semiMinorAxis - 2 * Math.SQRT2) < 1e-12,
    "taller rectangle y axis"
  );
  t.ok(
    taller.geometry.coordinates[0].every(
      (coord) => Number.isFinite(coord[0]) && Number.isFinite(coord[1])
    ),
    "taller rectangle coordinates are finite"
  );

  // An isotropic distribution (equal x and y variance, no covariance) also
  // divided 0 by 0; it should return an unrotated circle.
  const square = standardDeviationalEllipse(
    featureCollection([
      point([0, 0]),
      point([1, 0]),
      point([0, 1]),
      point([1, 1]),
    ])
  );
  const squareProps = square.properties!.standardDeviationalEllipse;
  t.equal(squareProps.angle, 0, "square is not rotated");
  t.ok(
    Math.abs(squareProps.semiMajorAxis - squareProps.semiMinorAxis) < 1e-12,
    "square axes are equal"
  );

  // Wider than tall already worked via the infinite-slope limit; guard it.
  const wider = standardDeviationalEllipse(
    featureCollection([
      point([0, 0]),
      point([4, 0]),
      point([0, 1]),
      point([4, 1]),
    ])
  );
  t.equal(
    wider.properties!.standardDeviationalEllipse.angle,
    90,
    "wider rectangle keeps its existing rotation"
  );
  t.end();
});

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
