// Feature: samudra-pangandaran-tours, Properties 3, 4 and 5
// Validates: Requirements 4.2 to 4.7
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import fc from "fast-check";
import { formatTimeWib, parseTime } from "../js/format.js";
import { orderSpots, planItinerary, TOUR_BUDGET_MIN } from "../js/planner.js";

const { spots } = JSON.parse(await readFile(new URL("../data/spots.json", import.meta.url), "utf8"));
const byId = new Map(spots.map((s) => [s.id, s]));

const wantsArb = fc.record(
  { sunrise: fc.boolean(), sunset: fc.boolean(), water: fc.boolean(), nature: fc.boolean() },
  { requiredKeys: [] },
);
const requestArb = fc.record(
  {
    tourLength: fc.constantFrom("half-day", "full-day", "two-day"),
    startTime: fc.integer({ min: 5 * 60, max: 15 * 60 }).map(formatTimeWib),
    wants: wantsArb,
  },
  { requiredKeys: ["wants"] },
);

test("Property 3: stops fit opening hours, do not overlap and stay within the length budget", () => {
  fc.assert(
    fc.property(requestArb, (request) => {
      const { itinerary, assumptions } = planItinerary({ spots, date: "2027-01-02", ...request });
      const length = request.tourLength ?? "half-day";
      if (!request.tourLength) assert.ok(assumptions.some((a) => /half-day/.test(a)));
      const days = new Map();
      for (const stop of itinerary) {
        const spot = byId.get(stop.spotId);
        const start = parseTime(stop.start);
        const end = parseTime(stop.end);
        assert.ok(start >= parseTime(spot.opens) && end <= parseTime(spot.closes), `${stop.spotId} hours`);
        assert.ok(start < end);
        days.set(stop.day, [...(days.get(stop.day) ?? []), { start, end }]);
      }
      for (const stops of days.values()) {
        for (let i = 1; i < stops.length; i += 1) assert.ok(stops[i].start >= stops[i - 1].end, "overlap");
        assert.ok(stops.at(-1).end - stops[0].start <= TOUR_BUDGET_MIN[length], "span");
      }
    }),
    { numRuns: 200 },
  );
});

// Independent reference for Property 4.
function referenceBest(list, ctx) {
  let best = null;
  const walk = (rest, order) => {
    if (!rest.length) {
      let clock = ctx.startMin;
      let travel = 0;
      for (let i = 0; i < order.length; i += 1) {
        const s = order[i];
        if (i > 0) {
          const t = order[i - 1].travelMinutes[s.id];
          travel += t;
          clock += t;
        }
        const start = Math.max(clock, parseTime(s.opens), ctx.earliest[s.id] ?? 0);
        clock = start + ctx.durations[s.id];
        if (clock > parseTime(s.closes)) return;
      }
      if (best === null || travel < best) best = travel;
      return;
    }
    rest.forEach((s, i) => walk([...rest.slice(0, i), ...rest.slice(i + 1)], [...order, s]));
  };
  walk(list, []);
  return best;
}

const instanceArb = fc
  .integer({ min: 1, max: 6 })
  .chain((n) =>
    fc.record({
      travel: fc.array(fc.array(fc.integer({ min: 0, max: 90 }), { minLength: n, maxLength: n }), { minLength: n, maxLength: n }),
      opens: fc.array(fc.integer({ min: 5, max: 10 }), { minLength: n, maxLength: n }),
      closes: fc.array(fc.integer({ min: 14, max: 19 }), { minLength: n, maxLength: n }),
      durations: fc.array(fc.integer({ min: 30, max: 150 }), { minLength: n, maxLength: n }),
      startMin: fc.integer({ min: 5 * 60, max: 12 * 60 }),
      n: fc.constant(n),
    }),
  );

test("Property 4: orderSpots matches the brute-force minimum travel", () => {
  fc.assert(
    fc.property(instanceArb, (inst) => {
      const ids = Array.from({ length: inst.n }, (_, i) => `s${i}`);
      const list = ids.map((id, i) => ({
        id,
        opens: formatTimeWib(inst.opens[i] * 60),
        closes: formatTimeWib(inst.closes[i] * 60),
        travelMinutes: Object.fromEntries(ids.filter((o) => o !== id).map((o) => [o, inst.travel[i][Number(o.slice(1))]])),
      }));
      const ctx = { startMin: inst.startMin, durations: Object.fromEntries(ids.map((id, i) => [id, inst.durations[i]])), earliest: {} };
      const expected = referenceBest(list, ctx);
      const order = orderSpots(list, null, ctx);
      if (expected === null) return assert.equal(order, null);
      assert.ok(order);
      const travel = order.slice(1).reduce((sum, s, i) => sum + order[i].travelMinutes[s.id], 0);
      assert.equal(travel, expected);
    }),
    { numRuns: 200 },
  );
});

test("Property 5: sunrise first, sunset last", () => {
  fc.assert(
    fc.property(requestArb, (request) => {
      const { itinerary, unmet } = planItinerary({ spots, date: "2027-01-02", ...request });
      const { sunrise, sunset } = request.wants;
      const sunsetUnmet = unmet.some((u) => /sunset/i.test(u));
      const sunriseUnmet = unmet.some((u) => /sunrise/i.test(u));
      if (sunrise) {
        assert.equal(sunriseUnmet, false);
        assert.equal(itinerary[0].spotId, "pantai-timur");
        assert.equal(itinerary[0].activityId, "timur-sunrise");
      }
      if (sunset && !sunsetUnmet) assert.equal(itinerary.at(-1).spotId, "pantai-barat");
      // Sunset is only given up when the single-day half-day budget cannot hold both ends of the day.
      if (sunset && sunsetUnmet) assert.ok((request.tourLength ?? "half-day") === "half-day");
    }),
    { numRuns: 200 },
  );
});

test("a request without a length gets a half-day with a stated assumption", () => {
  const result = planItinerary({ spots, wants: {} });
  assert.ok(result.assumptions[0].includes("half-day"));
  assert.ok(result.itinerary.length > 0);
});
