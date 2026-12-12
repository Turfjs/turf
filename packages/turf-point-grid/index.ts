import {
  BBox,
  Feature,
  Polygon,
  MultiPolygon,
  FeatureCollection,
  Point,
  GeoJsonProperties,
} from "geojson";
import { booleanWithin as within } from "@turf/boolean-within";
import { distance } from "@turf/distance";
import { point, featureCollection, Units } from "@turf/helpers";

/**
 * Creates a grid of points
 *
 * @function
 * @param {BBox} bbox extent of grid in [minX, minY, maxX, maxY] order
 * @param {number} cellSide the distance between points
 * @param {Object} [options={}] Optional parameters
 * @param {Units} [options.units='kilometers'] the units of the cellSide value.  Supports all valid Turf {@link https://github.com/Turfjs/turf/blob/master/packages/turf-helpers/README_UNITS.md Units}
 * @param {Feature<Polygon|MultiPolygon>} [options.mask] if passed a Polygon or MultiPolygon, the grid Points will be created only inside it
 * @param {Object} [options.properties={}] passed to each point of the grid
 * @returns {FeatureCollection<Point>} grid of points
 * @example
 * var extent = [-70.823364, -33.553984, -70.473175, -33.302986];
 * var cellSide = 3;
 * var options = {units: 'miles'};
 *
 * var grid = turf.pointGrid(extent, cellSide, options);
 *
 * //addToMap
 * var addToMap = [grid];
 */
function pointGrid<P extends GeoJsonProperties = GeoJsonProperties>(
  bbox: BBox,
  cellSide: number,
  options: {
    units?: Units;
    mask?: Feature<Polygon | MultiPolygon>;
    properties?: P;
  } = {}
): FeatureCollection<Point, P> {
  // Default parameters
  if (options.mask && !options.units) options.units = "kilometers";

  // Containers
  var results = [];

  // Typescript handles the Type Validation
  // if (cellSide === null || cellSide === undefined) throw new Error('cellSide is required');
  // if (!isNumber(cellSide)) throw new Error('cellSide is invalid');
  // if (!bbox) throw new Error('bbox is required');
  // if (!Array.isArray(bbox)) throw new Error('bbox must be array');
  // if (bbox.length !== 4) throw new Error('bbox must contain 4 numbers');
  // if (mask && ['Polygon', 'MultiPolygon'].indexOf(getType(mask)) === -1) throw new Error('options.mask must be a (Multi)Polygon');

  var west = bbox[0];
  var south = bbox[1];
  var east = bbox[2];
  var north = bbox[3];

  var xFraction = cellSide / distance([west, south], [east, south], options);
  var cellWidth = xFraction * (east - west);
  var yFraction = cellSide / distance([west, south], [west, north], options);
  var cellHeight = yFraction * (north - south);

  var bboxWidth = east - west;
  var bboxHeight = north - south;
  var columns = countCells(bboxWidth, cellWidth);
  var rows = countCells(bboxHeight, cellHeight);

  // adjust origin of the grid
  var deltaX = (bboxWidth - columns * cellWidth) / 2;
  var deltaY = (bboxHeight - rows * cellHeight) / 2;

  var currentX = west + deltaX;
  while (currentX <= east) {
    var currentY = south + deltaY;
    while (currentY <= north) {
      var cellPt = point([currentX, currentY], options.properties);
      if (options.mask) {
        if (within(cellPt, options.mask)) results.push(cellPt);
      } else {
        results.push(cellPt);
      }
      currentY += cellHeight;
    }
    currentX += cellWidth;
  }

  return featureCollection(results);
}

export { pointGrid };

/**
 * The number of whole cells of `size` that fit in `length`. Flooring the quotient alone loses a
 * cell when the length is an exact multiple of the size, because `0.3 / 0.1` is
 * `2.9999999999999996`; a quotient within rounding error of a whole number counts as that number.
 */
function countCells(length: number, size: number): number {
  const fits = length / size;
  const nearest = Math.round(fits);
  return Math.abs(fits - nearest) <= nearest * 1e-12
    ? nearest
    : Math.floor(fits);
}

export default pointGrid;
