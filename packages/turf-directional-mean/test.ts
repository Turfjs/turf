import test from "tape";
import path from "path";
import { fileURLToPath } from "url";
import { loadJsonFileSync } from "load-json-file";
import { writeJsonFileSync } from "write-json-file";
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

test("turf-directional-mean -- westbound and southbound lines", (t) => {
  const cases: Array<{
    name: string;
    coordinates: number[][];
    cartesianAngle: number;
    bearingAngle: number;
  }> = [
    {
      name: "west",
      coordinates: [
        [0, 0],
        [-1, 0],
      ],
      cartesianAngle: 180,
      bearingAngle: -90,
    },
    {
      name: "south",
      coordinates: [
        [0, 0],
        [0, -1],
      ],
      cartesianAngle: -90,
      bearingAngle: 180,
    },
    {
      name: "northwest",
      coordinates: [
        [0, 0],
        [-1, 1],
      ],
      cartesianAngle: 135,
      bearingAngle: -45,
    },
    {
      name: "southwest",
      coordinates: [
        [0, 0],
        [-1, -1],
      ],
      cartesianAngle: -135,
      bearingAngle: -135,
    },
  ];

  for (const { name, coordinates, cartesianAngle, bearingAngle } of cases) {
    const lines = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates },
        },
      ],
    } as Parameters<typeof directionalMean>[0];

    for (const planar of [true, false]) {
      const result = directionalMean(lines, { planar });
      const label = `${name}, planar=${planar}`;
      t.ok(
        Math.abs(result.properties.cartesianAngle - cartesianAngle) < 0.01,
        `${label}: cartesianAngle ${result.properties.cartesianAngle}`
      );
      t.ok(
        Math.abs(result.properties.bearingAngle - bearingAngle) < 0.01,
        `${label}: bearingAngle ${result.properties.bearingAngle}`
      );
      const [begin, end] = result.geometry.coordinates;
      const dotProduct =
        (end[0] - begin[0]) * (coordinates[1][0] - coordinates[0][0]) +
        (end[1] - begin[1]) * (coordinates[1][1] - coordinates[0][1]);
      t.ok(
        dotProduct > 0,
        `${label}: mean line points the same way as the input`
      );
    }
  }

  t.end();
});
