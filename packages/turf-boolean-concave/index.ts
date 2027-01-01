import { Feature, Polygon } from "geojson";
import { getGeom } from "@turf/invariant";

/**
 * Takes a polygon and return true or false as to whether it is concave or not.
 *
 * @function
 * @param {Feature<Polygon>} polygon to be evaluated
 * @returns {boolean} true/false
 * @example
 * var convexPolygon = turf.polygon([[[0,0],[0,1],[1,1],[1,0],[0,0]]]);
 *
 * turf.booleanConcave(convexPolygon)
 * //=false
 */
function booleanConcave(polygon: Feature<Polygon> | Polygon) {
  // Taken from https://stackoverflow.com/a/1881201 & https://stackoverflow.com/a/25304159
  const coords = getGeom(polygon).coordinates;
  if (coords[0].length <= 4) {
    return false;
  }

  let sign = 0;
  const n = coords[0].length - 1;
  for (let i = 0; i < n; i++) {
    const dx1 = coords[0][(i + 2) % n][0] - coords[0][(i + 1) % n][0];
    const dy1 = coords[0][(i + 2) % n][1] - coords[0][(i + 1) % n][1];
    const dx2 = coords[0][i][0] - coords[0][(i + 1) % n][0];
    const dy2 = coords[0][i][1] - coords[0][(i + 1) % n][1];
    const zcrossproduct = dx1 * dy2 - dy1 * dx2;
    // Collinear vertices don't turn either way, so they can't make a polygon concave
    if (zcrossproduct === 0) continue;
    if (sign === 0) {
      sign = Math.sign(zcrossproduct);
    } else if (sign !== Math.sign(zcrossproduct)) {
      return true;
    }
  }
  return false;
}

export { booleanConcave };
export default booleanConcave;
