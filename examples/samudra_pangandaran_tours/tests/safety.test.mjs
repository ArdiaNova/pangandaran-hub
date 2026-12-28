// Feature: samudra-pangandaran-tours, Properties 6 and 7
// Validates: Requirements 5.6 to 5.10
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import fc from "fast-check";
import { applySafetyCheck, classifyActivity, resolveReadings } from "../js/safety.js";

const { spots } = JSON.parse(await readFile(new URL("../data/spots.json", import.meta.url), "utf8"));
const conditions = JSON.parse(await readFile(new URL("../data/conditions.json", import.meta.url), "utf8"));
const TODAY = "2027-01-01";
const allActivities = new Map(spots.flatMap((s) => [s.activities.map((a) => [a.id, { a, spotId: s.id }])]).flat());

const rulesArb = fc.record({
  highTideLevelM: fc.double({ min: 0.5, max: 3, noNaN: true }),
  maxSurfHeightM: fc.double({ min: 0.5, max: 3, noNaN: true }),
  maxRainChancePct: fc.integer({ min: 10, max: 100 }),
  maxWindKmh: fc.integer({ min: 10, max: 60 }),
});
const readingArb = fc.record({
  tideLevelM: fc.double({ min: 0, max: 3.5, noNaN: true }),
  surfHeightM: fc.double({ min: 0, max: 3.5, noNaN: true }),
  rainChancePct: fc.integer({ min: 0, max: 100 }),
  windKmh: fc.integer({ min: 0, max: 80 }),
});

test("Property 6: risk matches thresholds and reasons name exactly the exceeded metrics", () => {
  fc.assert(
    fc.property(rulesArb, readingArb, fc.constantFrom("water", "land"), (rules, reading, type) => {
      const { risky, reasons } = classifyActivity({ type }, reading, rules);
      const exceeded = [
        reading.tideLevelM >= rules.highTideLevelM && "tideLevelM",
        reading.surfHeightM >= rules.maxSurfHeightM && "surfHeightM",
        reading.rainChancePct >= rules.maxRainChancePct && "rainChancePct",
        reading.windKmh >= rules.maxWindKmh && "windKmh",
      ].filter(Boolean);
      if (type === "land") return assert.deepEqual({ risky, reasons }, { risky: false, reasons: [] });
      assert.equal(risky, exceeded.length > 0);
      assert.deepEqual(reasons.map((r) => r.metric).sort(), exceeded.sort());
    }),
    { numRuns: 200 },
  );
});

const stopArb = fc
  .constantFrom(...allActivities.keys())
  .chain((activityId) =>
    fc.record({
      spotId: fc.constant(allActivities.get(activityId).spotId),
      activityId: fc.constant(activityId),
      start: fc.constantFrom("06:00", "09:30", "13:00", "16:30"),
      day: fc.constantFrom(1, 2),
    }),
  );

test("Property 7: the check removes risk, keeps safe stops and lists every swap", () => {
  fc.assert(
    fc.property(fc.array(stopArb, { minLength: 1, maxLength: 6 }), fc.constantFrom(1, 2, 3), (rawStops, firstDay) => {
      const itinerary = rawStops.map((s) => ({ ...s, end: "18:00" }));
      // Days 1 to 4 are covered by the dataset; two-day tours starting on day 3 stay inside it.
      const date = `2027-01-0${1 + firstDay}`;
      const result = applySafetyCheck({ itinerary, date, conditions, spots, today: TODAY });
      assert.equal(result.status, "checked");
      assert.equal(result.itinerary.length + result.swaps.filter((s) => s.to === null).length, itinerary.length);
      const changed = [];
      itinerary.forEach((stop, i) => {
        const before = allActivities.get(stop.activityId).a;
        const out = result.itinerary[i];
        if (out.activityId === stop.activityId) return assert.deepEqual(out, stop);
        // Only water activities are replaced, and the stop keeps its place and start time.
        assert.equal(before.type, "water");
        assert.equal(allActivities.get(out.activityId).a.type, "land");
        assert.equal(out.spotId, stop.spotId);
        assert.equal(out.start, stop.start);
        changed.push(stop.activityId);
      });
      assert.deepEqual(result.swaps.map((s) => s.from), changed);
      for (const swap of result.swaps) {
        assert.ok(swap.reasons.length > 0);
        for (const r of swap.reasons) assert.ok(r.metric && r.value !== undefined && r.threshold !== undefined);
      }
      assert.ok(result.swaps.length <= itinerary.length);
      for (const stop of result.itinerary) assert.ok(allActivities.has(stop.activityId));
    }),
    { numRuns: 200 },
  );
});

test("a water activity left in the output is never risky", () => {
  fc.assert(
    fc.property(fc.array(stopArb, { minLength: 1, maxLength: 6 }), fc.constantFrom("2027-01-02", "2027-01-03", "2027-01-05"), (rawStops, date) => {
      const itinerary = rawStops.map((s) => ({ ...s, end: "18:00" }));
      const readings = resolveReadings(conditions, TODAY);
      const { itinerary: out } = applySafetyCheck({ itinerary, date, conditions, spots, today: TODAY });
      for (const stop of out) {
        const a = allActivities.get(stop.activityId).a;
        const day = new Date(Date.parse(`${date}T00:00:00Z`) + (stop.day - 1) * 86400000).toISOString().slice(0, 10);
        const [h, m] = stop.start.split(":").map(Number);
        const reading = readings.find((r) => {
          const [from, to] = r.slot.split("-").map((t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)));
          return r.date === day && h * 60 + m >= from && h * 60 + m < to;
        });
        assert.equal(classifyActivity(a, reading, conditions.rules).risky, false);
      }
    }),
    { numRuns: 200 },
  );
});

test("unknown date: not checked, itinerary unchanged, advice to check locally", () => {
  const itinerary = [{ spotId: "citumang", activityId: "citumang-rafting", start: "10:00", end: "11:30", day: 1 }];
  const result = applySafetyCheck({ itinerary, date: "2030-06-01", conditions, spots, today: TODAY });
  assert.equal(result.status, "unknown");
  assert.deepEqual(result.itinerary, itinerary);
  assert.match(result.notice, /check local conditions/i);
  assert.match(result.notice, /simulated/i);
});

test("high-tide day swaps surfing for a land activity with the reading named", () => {
  const itinerary = [{ spotId: "batu-karas", activityId: "karas-surf", start: "09:00", end: "11:00", day: 1 }];
  const result = applySafetyCheck({ itinerary, date: "2027-01-03", conditions, spots, today: TODAY });
  assert.equal(result.status, "checked");
  assert.equal(result.itinerary[0].activityId, "karas-lunch");
  assert.match(result.swaps[0].text, /tide level 2\.3 m is at or above the 2 m limit/);
});
