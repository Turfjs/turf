import Benchmark from "benchmark";
import * as random from "@turf/random";
import * as meta from "./index.js";

// Benchmark Results:
// coordAll - point x 57,760,295 ops/sec ±0.58% (99 runs sampled)
// coordAll - points x 229,013 ops/sec ±0.32% (100 runs sampled)
// coordAll - polygon x 35,424,522 ops/sec ±0.57% (97 runs sampled)
// coordAll - polygons x 37,116 ops/sec ±0.41% (99 runs sampled)
// coordEach - point x 89,756,701 ops/sec ±0.91% (96 runs sampled)
// coordEach - points x 174,514 ops/sec ±0.23% (95 runs sampled)
// coordEach - polygon x 19,102,374 ops/sec ±0.58% (98 runs sampled)
// coordEach - polygons x 21,186 ops/sec ±0.86% (99 runs sampled)
// coordReduce - point x 63,230,078 ops/sec ±0.81% (94 runs sampled)
// coordReduce - points x 117,687 ops/sec ±0.41% (99 runs sampled)
// coordReduce - polygon x 12,760,267 ops/sec ±0.41% (94 runs sampled)
// coordReduce - polygons x 13,988 ops/sec ±0.52% (96 runs sampled)
// featureEach - point x 190,072,721 ops/sec ±0.94% (97 runs sampled)
// featureEach - points x 4,232,571 ops/sec ±0.55% (97 runs sampled)
// featureEach - polygon x 189,438,234 ops/sec ±1.75% (97 runs sampled)
// featureEach - polygons x 4,263,595 ops/sec ±0.42% (93 runs sampled)
// featureReduce - point x 110,554,031 ops/sec ±1.13% (97 runs sampled)
// featureReduce - points x 255,003 ops/sec ±0.24% (98 runs sampled)
// featureReduce - polygon x 111,600,899 ops/sec ±0.30% (99 runs sampled)
// featureReduce - polygons x 254,527 ops/sec ±0.18% (98 runs sampled)
// findPoint - point x 74,713,444 ops/sec ±1.41% (95 runs sampled)
// findPoint - points x 75,195,385 ops/sec ±0.84% (97 runs sampled)
// findPoint - polygon x 67,239,022 ops/sec ±1.14% (93 runs sampled)
// findPoint - polygons x 67,665,211 ops/sec ±1.00% (93 runs sampled)
// findSegment - point x 114,563,501 ops/sec ±1.38% (92 runs sampled)
// findSegment - points x 114,296,744 ops/sec ±1.74% (95 runs sampled)
// findSegment - polygon x 67,750,003 ops/sec ±0.69% (97 runs sampled)
// findSegment - polygons x 67,566,217 ops/sec ±0.81% (97 runs sampled)
// flattenEach - point x 95,265,771 ops/sec ±1.18% (96 runs sampled)
// flattenEach - points x 204,630 ops/sec ±0.33% (101 runs sampled)
// flattenEach - polygon x 92,304,339 ops/sec ±1.54% (92 runs sampled)
// flattenEach - polygons x 193,753 ops/sec ±0.74% (98 runs sampled)
// flattenReduce - point x 45,808,012 ops/sec ±0.53% (97 runs sampled)
// flattenReduce - points x 78,266 ops/sec ±0.46% (98 runs sampled)
// flattenReduce - polygon x 44,395,180 ops/sec ±0.61% (98 runs sampled)
// flattenReduce - polygons x 76,833 ops/sec ±0.42% (94 runs sampled)
// geomEach - point x 162,282,328 ops/sec ±2.43% (88 runs sampled)
// geomEach - points x 290,347 ops/sec ±0.80% (95 runs sampled)
// geomEach - polygon x 155,058,134 ops/sec ±2.89% (86 runs sampled)
// geomEach - polygons x 295,421 ops/sec ±0.43% (95 runs sampled)
// geomReduce - point x 106,258,100 ops/sec ±0.88% (91 runs sampled)
// geomReduce - points x 178,611 ops/sec ±0.36% (101 runs sampled)
// geomReduce - polygon x 103,624,701 ops/sec ±2.18% (96 runs sampled)
// geomReduce - polygons x 176,383 ops/sec ±0.29% (95 runs sampled)
// lineEach - point x 45,412,425 ops/sec ±0.67% (98 runs sampled)
// lineEach - points x 89,179 ops/sec ±0.40% (100 runs sampled)
// lineEach - polygon x 37,517,837 ops/sec ±0.43% (96 runs sampled)
// lineEach - polygons x 63,323 ops/sec ±0.64% (99 runs sampled)
// lineReduce - point x 37,934,662 ops/sec ±0.37% (97 runs sampled)
// lineReduce - points x 90,542 ops/sec ±0.32% (98 runs sampled)
// lineReduce - polygon x 27,000,244 ops/sec ±0.26% (99 runs sampled)
// lineReduce - polygons x 41,453 ops/sec ±0.33% (94 runs sampled)
// propEach - point x 227,825,577 ops/sec ±3.73% (77 runs sampled)
// propEach - points x 2,999,510 ops/sec ±1.60% (91 runs sampled)
// propEach - polygon x 233,984,338 ops/sec ±4.00% (79 runs sampled)
// propEach - polygons x 2,929,264 ops/sec ±1.58% (90 runs sampled)
// propReduce - point x 137,874,641 ops/sec ±1.61% (94 runs sampled)
// propReduce - points x 246,669 ops/sec ±0.20% (97 runs sampled)
// propReduce - polygon x 136,664,242 ops/sec ±1.76% (91 runs sampled)
// propReduce - polygons x 249,009 ops/sec ±0.36% (101 runs sampled)
// segmentEach - point x 42,359,796 ops/sec ±0.61% (96 runs sampled)
// segmentEach - points x 78,390 ops/sec ±0.21% (97 runs sampled)
// segmentEach - polygon x 8,574,498 ops/sec ±0.24% (98 runs sampled)
// segmentEach - polygons x 9,502 ops/sec ±0.62% (99 runs sampled)
// segmentReduce - point x 34,865,144 ops/sec ±0.40% (99 runs sampled)
// segmentReduce - points x 75,582 ops/sec ±2.21% (98 runs sampled)
// segmentReduce - polygon x 5,200,307 ops/sec ±0.30% (94 runs sampled)
// segmentReduce - polygons x 5,696 ops/sec ±0.26% (97 runs sampled)

const fixtures = {
  point: random.randomPoint(),
  points: random.randomPoint(1000),
  polygon: random.randomPolygon(),
  polygons: random.randomPolygon(1000),
};

const suite = new Benchmark.Suite("turf-meta");

const noop = () => {
  /* no-op */
};

const ONE_ARG_CALLS = new Set(["coordAll", "findSegment", "findPoint"]);

for (const [fnName, fn] of Object.entries(meta)) {
  for (const [fixtureName, geojson] of Object.entries(fixtures)) {
    suite.add(
      `${fnName} - ${fixtureName}`,
      ONE_ARG_CALLS.has(fnName)
        ? () => (fn as any)(geojson)
        : () => (fn as any)(geojson, noop)
    );
  }
}

suite.on("cycle", (e) => console.log(String(e.target))).run();
