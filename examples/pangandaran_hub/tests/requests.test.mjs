// Validates: Requirement 9 (minimal disclosure) of Pangandaran Hub Open Local Commerce
import assert from "node:assert/strict";
import test from "node:test";
import { assertNoForbiddenFields, demoRequest, giftRequest, stayRequest, tourRequest } from "../js/requests.js";
import { request } from "./fixtures.mjs";

test("each peer request has exactly its contract fields", () => {
  assert.deepEqual(Object.keys(stayRequest(request)).sort(), ["accessibility_needs", "accommodation_budget_idr", "check_in", "check_out", "party_size"]);
  assert.deepEqual(Object.keys(tourRequest(request)).sort(), ["budget_idr", "date", "nature", "party_size", "sunrise", "sunset", "tour_length", "water"]);
  const itinerary = [{ spotId: "pantai-barat", activityId: "barat-sunset", activity: "Sunset", spot: "Pantai Barat", type: "land", start: "17:18", end: "18:18", day: 1 }];
  const gift = giftRequest(request, itinerary);
  assert.deepEqual(Object.keys(gift).sort(), ["avoid_fragile", "date", "excluded_ingredients", "gift_budget_idr", "itinerary", "listed_allergen_preferences", "min_shelf_life_days", "party_size"]);
  assert.deepEqual(gift.itinerary, [{ spotId: "pantai-barat", start: "17:18", end: "18:18", day: 1 }]);
});

test("the stay and tour requests carry no gift data, and the gift request carries no budget for other peers", () => {
  const stay = JSON.stringify(stayRequest(request)), tour = JSON.stringify(tourRequest(request));
  assert.doesNotMatch(stay + tour, /peanut|gift|shelf/i);
  assert.doesNotMatch(JSON.stringify(giftRequest(request, [])), /accommodation|tour_length|check_out/);
});

test("any private or forbidden field is refused at any depth", () => {
  for (const key of ["apiKey", "api_key", "token", "name", "email", "phone", "payment", "history", "prompt", "sly_data", "commissionRate", "roomBookingRef", "otherPeerReceipt"]) {
    assert.throws(() => assertNoForbiddenFields({ ok: 1, nested: [{ [key]: "x" }] }), /must never cross/, key);
  }
  assert.doesNotThrow(() => assertNoForbiddenFields({ party_size: 4, itinerary: [{ spotId: "a" }] }));
});

test("the fixed demo request follows the frozen contract with relative dates", () => {
  const r = demoRequest("2027-01-01");
  assert.equal(r.checkIn, "2027-01-03");
  assert.equal(r.checkOut, "2027-01-05");
  assert.equal(r.partySize, 4);
  assert.equal(r.packageBudgetIdr, 2000000);
  assert.deepEqual(r.excludedIngredients, ["peanut"]);
  assert.equal(r.avoidFragile, true);
});
