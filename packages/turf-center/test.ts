import test from "tape";
import { glob } from "glob";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { bboxPolygon } from "@turf/bbox-polygon";
import { bbox } from "@turf/bbox";
import { featureEach, coordEach } from "@turf/meta";
import { lineString, featureCollection } from "@turf/helpers";
import { center } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("turf-center", (t) => {
  glob
    .sync(path.join(__dirname, "test", "in", "*.geojson"))
    .forEach((filepath) => {
      const geojson = loadJsonFileSync(filepath);
      const options = geojson.options || {};
      options.properties = { "marker-symbol": "star", "marker-color": "#F00" };
      const centered = center(geojson, options);

      // Display Results
      const results = featureCollection([centered]);
      featureEach(geojson, (feature) => results.features.push(feature));
      const extent = bboxPolygon(bbox(geojson));
      extent.properties = {
        stroke: "#00F",
        "stroke-width": 1,
        "fill-opacity": 0,
      };
      coordEach(extent, (coord) =>
        results.features.push(
          lineString([coord, centered.geometry.coordinates], {
            stroke: "#00F",
            "stroke-width": 1,
          })
        )
      );
      results.features.push(extent);

      const out = filepath.replace(
        path.join("test", "in"),
        path.join("test", "out")
      );
      if (process.env.REGEN) writeJsonFileSync(out, results);
      t.deepEqual(results, loadJsonFileSync(out), path.parse(filepath).name);
    });
  t.end();
});

test("turf-center -- properties", (t) => {
  const line = lineString([
    [0, 0],
    [1, 1],
  ]);
  const pt = center(line, { properties: { foo: "bar" } });
  t.equal(pt.properties.foo, "bar", "translate properties");
  t.end();
});

test("turf-center -- cached 3D bbox", (t) => {
  const line = lineString([
    [10, 20, 100],
    [14, 26, 200],
  ]);
  const expected = center(line).geometry.coordinates;
  line.bbox = [10, 20, 100, 14, 26, 200];
  t.deepEqual(center(line).geometry.coordinates, expected);
  t.end();
});
