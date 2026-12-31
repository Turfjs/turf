import {
  lineString,
  multiLineString,
  polygon,
  multiPolygon,
} from "@turf/helpers";
import { length } from "./index.js";

const ring = [
  [0, 0],
  [0, 1],
  [1, 1],
  [0, 0],
];

length(lineString(ring).geometry);
length(multiLineString([ring]).geometry, { units: "miles" });
length(polygon([ring]).geometry);
length(multiPolygon([[ring]]).geometry);
