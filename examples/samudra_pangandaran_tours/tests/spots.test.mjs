// Feature: samudra-pangandaran-tours, Property 2: Spot catalogue completeness
// Validates: Requirements 2.3, 2.6
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import fc from "fast-check";

const { spots } = JSON.parse(await readFile(new URL("../data/spots.json", import.meta.url), "utf8"));
const TIMES = ["sunrise", "morning", "midday", "afternoon", "sunset"];
const HHMM = /^\d{2}:\d{2}$/;

test("catalogue lists the six spots", () => {
  assert.deepEqual(
    spots.map((s) => s.id).sort(),
    ["batu-karas", "cagar-alam", "citumang", "green-canyon", "pantai-barat", "pantai-timur"],
  );
});

test("Property 2: every spot is complete and has non-negative travel times to every other spot", () => {
  fc.assert(
    fc.property(fc.constantFrom(...spots), (spot) => {
      for (const key of ["id", "name", "area", "bestTime", "opens", "closes"]) assert.ok(spot[key], `${spot.id}.${key}`);
      assert.ok(TIMES.includes(spot.bestTime));
      assert.match(spot.opens, HHMM);
      assert.match(spot.closes, HHMM);
      assert.ok(spot.activities.length > 0);
      for (const a of spot.activities) {
        assert.ok(a.id && a.name);
        assert.ok(["water", "land"].includes(a.type));
        assert.ok(Number.isInteger(a.durationMin) && a.durationMin > 0);
      }
      const others = spots.map((s) => s.id).filter((id) => id !== spot.id).sort();
      assert.deepEqual(Object.keys(spot.travelMinutes).sort(), others);
      for (const v of Object.values(spot.travelMinutes)) assert.ok(typeof v === "number" && v >= 0);
    }),
    { numRuns: 100 },
  );
});

test("every water activity names a land safe alternative in the catalogue", () => {
  const all = new Map(spots.flatMap((s) => s.activities.map((a) => [a.id, a])));
  for (const a of all.values()) {
    if (a.type === "water") assert.equal(all.get(a.safeAlternativeId)?.type, "land", a.id);
  }
});
