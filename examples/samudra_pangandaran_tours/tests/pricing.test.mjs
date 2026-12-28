// Feature: samudra-pangandaran-tours, Properties 8, 9 and 10
// Validates: Requirements 6.3, 6.4, 6.7, 6.8
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import fc from "fast-check";
import { estimatePrice } from "../js/pricing.js";
import { applySafetyCheck } from "../js/safety.js";

const read = async (n) => JSON.parse(await readFile(new URL(`../data/${n}.json`, import.meta.url), "utf8"));
const { spots } = await read("spots");
const conditions = await read("conditions");
const catalogue = await read("prices");
const activities = new Map(spots.flatMap((s) => s.activities.map((a) => [a.id, { a, spotId: s.id }])));

const itineraryArb = fc.array(
  fc.constantFrom(...activities.keys()).chain((activityId) =>
    fc.record({
      spotId: fc.constant(activities.get(activityId).spotId),
      activityId: fc.constant(activityId),
      start: fc.constantFrom("06:00", "09:30", "13:00", "16:30"),
      end: fc.constant("18:00"),
      day: fc.constantFrom(1, 2),
    }),
  ),
  { minLength: 1, maxLength: 6 },
);
const partyArb = fc.integer({ min: 1, max: 30 });
const transportArb = fc.constantFrom("none", "scooter", "car");

test("Property 8: line totals, IDR total and USD total add up", () => {
  fc.assert(
    fc.property(itineraryArb, partyArb, transportArb, (itinerary, partySize, transport) => {
      const e = estimatePrice({ itinerary, partySize, transport, catalogue });
      for (const l of e.lines) assert.equal(l.totalIdr, l.qty * l.unitIdr);
      assert.equal(e.totalIdr, e.lines.reduce((s, l) => s + l.totalIdr, 0));
      assert.equal(e.totalUsd, Math.round(e.totalIdr / e.usdRate));
      assert.equal(e.usdRate, catalogue.usdRate);
      assert.equal(e.label, "approx.");
      for (const needed of [catalogue.guideFee.label, catalogue.transport.find((t) => t.id === transport).label]) {
        assert.ok(e.lines.some((l) => l.item === needed), needed);
      }
    }),
    { numRuns: 200 },
  );
});

test("Property 9: pricing follows the revised itinerary", () => {
  fc.assert(
    fc.property(itineraryArb, partyArb, fc.constantFrom("2027-01-02", "2027-01-03", "2027-01-04"), (itinerary, partySize, date) => {
      const checked = applySafetyCheck({ itinerary, date, conditions, spots, today: "2027-01-01" });
      assert.equal(checked.status, "checked");
      const e = estimatePrice({ itinerary: checked.itinerary, partySize, catalogue });
      const boatStops = checked.itinerary.filter((s) => catalogue.boatRental.activityIds.includes(s.activityId)).length;
      const boatLine = e.lines.find((l) => l.item === catalogue.boatRental.label);
      assert.equal(boatLine?.qty ?? 0, boatStops * (boatStops ? Math.ceil(partySize / catalogue.boatRental.capacity) : 0));
      for (const swap of checked.swaps) {
        const ticket = catalogue.parkTickets.find((t) => t.activityIds.includes(swap.to));
        if (ticket) assert.ok(e.lines.some((l) => l.item === ticket.label), `${ticket.label} for ${swap.to}`);
      }
    }),
    { numRuns: 200 },
  );
});

test("Property 10: over-budget amount is total minus budget, else zero", () => {
  fc.assert(
    fc.property(itineraryArb, partyArb, transportArb, fc.integer({ min: 0, max: 20_000_000 }), (itinerary, partySize, transport, budgetIdr) => {
      const e = estimatePrice({ itinerary, partySize, transport, budgetIdr, catalogue });
      assert.equal(e.overBudgetIdr, Math.max(0, e.totalIdr - budgetIdr));
      assert.equal(Boolean(e.suggestion), e.overBudgetIdr > 0);
    }),
    { numRuns: 200 },
  );
});

test("swapped riverboat is priced as the canyon viewpoint, with no boat line", () => {
  const trip = [{ spotId: "green-canyon", activityId: "canyon-riverboat", start: "09:00", end: "11:00", day: 1 }];
  const checked = applySafetyCheck({ itinerary: trip, date: "2027-01-03", conditions, spots, today: "2027-01-01" });
  const e = estimatePrice({ itinerary: checked.itinerary, partySize: 4, catalogue });
  assert.ok(!e.lines.some((l) => l.item === "Boat rental"));
  assert.equal(e.lines.find((l) => /Green Canyon/.test(l.item)).totalIdr, 4 * 20000);
});
