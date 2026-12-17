import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
import { lineStrings } from "@turf/helpers";
import { directionalMean } from "./index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

test("turf-directional-mean", (t) => {
  const outGpsJsonPath1 = path.join(
    __dirname,
    "test",
    "out",
    "bus_route_gps1.json"
  );
  const outGpsJsonPath2 = path.join(
    __dirname,
    "test",
    "out",
    "bus_route_gps2.json"
  );
  const outUtmJsonPath1 = path.join(
    __dirname,
    "test",
    "out",
    "bus_route_utm1.json"
  );
  const outUtmJsonPath2 = path.join(
    __dirname,
    "test",
    "out",
    "bus_route_utm2.json"
  );

  const utmFilepath = path.join(__dirname, "test", "in", "bus_route_utm.json");
  const utmGeojson = loadJsonFileSync(utmFilepath);

  const gpsFilepath = path.join(__dirname, "test", "in", "bus_route_gps.json");
  const gpsGeojson = loadJsonFileSync(gpsFilepath);

  // utm
  let utmResult1 = directionalMean(utmGeojson, {
    planar: true,
    segment: false,
  });
  t.deepEqual(utmResult1, loadJsonFileSync(outUtmJsonPath1), "utm");
  // utm segment
  let utmResult2 = directionalMean(utmGeojson, {
    planar: true,
    segment: true,
  });
  t.deepEqual(utmResult2, loadJsonFileSync(outUtmJsonPath2), "utm segment");

  // gps
  let gpsResult1 = directionalMean(gpsGeojson, {
    planar: false,
  });
  t.deepEqual(gpsResult1, loadJsonFileSync(outGpsJsonPath1), "gps");
  // gps segment
  let gpsResult2 = directionalMean(gpsGeojson, {
    planar: false,
    segment: true,
  });
  t.deepEqual(gpsResult2, loadJsonFileSync(outGpsJsonPath2), "gps segment");

  if (process.env.REGEN) {
    writeJsonFileSync(outGpsJsonPath1, gpsResult1);
    writeJsonFileSync(outGpsJsonPath2, gpsResult2);
    writeJsonFileSync(outUtmJsonPath1, utmResult1);
    writeJsonFileSync(outUtmJsonPath2, utmResult2);
  }

  t.end();
});

test("turf-directional-mean preserves westward and southward directions", (t) => {
  const west = lineStrings([
    [
      [0, 0],
      [-1, 0],
    ],
  ]);
  const south = lineStrings([
    [
      [0, 0],
      [0, -1],
    ],
  ]);

  for (const planar of [true, false]) {
    const westMean = directionalMean(west, { planar });
    const southMean = directionalMean(south, { planar });
    t.equal(westMean.properties.bearingAngle, -90, "westward bearing");
    t.equal(southMean.properties.bearingAngle, 180, "southward bearing");
    const [westStart, westEnd] = westMean.geometry.coordinates;
    const [southStart, southEnd] = southMean.geometry.coordinates;
    t.ok(westEnd[0] < westStart[0], "mean line runs west");
    t.ok(southEnd[1] < southStart[1], "mean line runs south");
  }
  t.end();
});

test("turf-directional-mean points north when directions cancel out", (t) => {
  const northAndSouth = lineStrings([
    [
      [0, 0],
      [0, 1],
    ],
    [
      [0, 1],
      [0, 0],
    ],
  ]);
  const eastAndWest = lineStrings([
    [
      [0, 0],
      [1, 0],
    ],
    [
      [1, 0],
      [0, 0],
    ],
  ]);

  for (const planar of [true, false]) {
    for (const lines of [northAndSouth, eastAndWest]) {
      const mean = directionalMean(lines, { planar });
      t.equal(mean.properties.bearingAngle, 0, "northward bearing");
    }
  }
  t.end();
});
