// Feature: samudra-pangandaran-tours, Property 11: Booking requires a safety check
// Validates: Requirements 6.12
import assert from "node:assert/strict";
import test from "node:test";
import fc from "fast-check";
import { bookTour } from "../js/booking.js";
import { SiteHarness } from "./site_harness.mjs";
import { DataStore } from "../js/data-store.js";
import { itineraryKey, SAFETY, TourState } from "../js/tour-state.js";

const spots = await DataStore.spots();
const stop = { spotId: "citumang", activityId: "citumang-walk", start: "10:00", end: "11:00", day: 1 };

test("Property 11: any state that is not safety-checked is refused and stays unbooked", () => {
  fc.assert(
    fc.property(
      fc.constantFrom(SAFETY.UNCHECKED, SAFETY.UNKNOWN),
      fc.boolean(),
      fc.boolean(),
      fc.integer({ min: 0, max: 5_000_000 }),
      (status, hasItinerary, hasEstimate, total) => {
        const state = new TourState();
        state.itinerary = hasItinerary ? [stop] : [];
        state.date = "2027-01-02";
        state.partySize = 2;
        state.safetyStatus = status;
        if (hasEstimate) state.estimate = { totalIdr: total, totalUsd: 1, usdRate: 18000, itineraryKey: itineraryKey(state.itinerary) };
        const result = bookTour(state, spots, total);
        assert.equal(result.ok, false);
        assert.ok(result.reason.length > 0);
        assert.equal(state.booking, null);
      },
    ),
    { numRuns: 200 },
  );
});

test("a checked, priced tour books once and shows a simulated reference", () => {
  const state = new TourState();
  state.itinerary = [stop];
  state.date = "2027-01-02";
  state.partySize = 2;
  state.safetyStatus = SAFETY.CHECKED;
  state.estimate = { totalIdr: 400000, totalUsd: 25, usdRate: 18000, itineraryKey: itineraryKey([stop]) };
  const first = bookTour(state, spots, 400000);
  assert.equal(first.ok, true);
  assert.match(first.booking.ref, /^ABT-[A-Z2-9]{5}$/);
  assert.equal(first.booking.simulated, true);
  assert.equal(bookTour(state, spots, 400000).ok, false);
});
