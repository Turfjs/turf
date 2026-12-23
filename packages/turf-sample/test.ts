import test from "tape";
import { point } from "@turf/helpers";
import { featureCollection } from "@turf/helpers";
import { sample } from "./index.js";

test("remove", function (t) {
  var points = featureCollection([
    point([1, 2], { team: "Red Sox" }),
    point([2, 1], { team: "Yankees" }),
    point([3, 1], { team: "Nationals" }),
    point([2, 2], { team: "Yankees" }),
    point([2, 3], { team: "Red Sox" }),
    point([4, 2], { team: "Yankees" }),
  ]);

  const results = sample(points, 4);

  t.equal(results.features.length, 4, "should sample 4 features");
  t.end();
});

test("sample -- num larger than the collection", function (t) {
  var points = featureCollection([point([1, 2]), point([2, 1]), point([3, 1])]);

  const results = sample(points, 100);
  t.equal(
    results.features.length,
    3,
    "returns every feature instead of dropping some"
  );
  t.true(
    results.features.every((feature) => feature !== undefined),
    "contains no undefined features"
  );
  t.equal(
    sample(points, Infinity).features.length,
    3,
    "Infinity returns every feature instead of looping forever"
  );
  t.throws(() => sample(points, NaN), /num must be a number/, "NaN throws");
  t.end();
});
