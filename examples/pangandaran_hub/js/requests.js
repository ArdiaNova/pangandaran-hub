// Builds the three peer requests from the visitor's package request. Each request is an
// exact allowlist (contracts.md section 8): nothing else can cross a peer boundary.
import { addDays, localToday } from "./date.js";

export const FORBIDDEN_FIELD = /^(api_?key|key|token|authorization|provider_?url|model|name|email|phone|address|payment|card|room_?booking_?ref|tour_?booking_?ref|order_?ref|conversation|history|prompt|private_?context|sly_data|other_?peer_?receipt|commission_?rate|commission_?amount)$/i;

/** The fixed Instant Demo request, with dates relative to `today` (contracts.md section 4). */
export function demoRequest(today = localToday()) {
  return {
    checkIn: addDays(today, 2), checkOut: addDays(today, 4), nights: 2, partySize: 4,
    tourLength: "full-day", packageBudgetIdr: 2000000, accommodationBudgetIdr: 900000,
    tourBudgetIdr: 600000, giftBudgetIdr: 300000, tourPreferences: ["nature", "water", "sunset"],
    accessibilityNeeds: [], excludedIngredients: ["peanut"], listedAllergenPreferences: ["peanut"],
    minShelfLifeDays: 7, avoidFragile: true,
  };
}

/** Throws when any key at any depth looks like a private or forbidden field. */
export function assertNoForbiddenFields(value, path = "request") {
  if (!value || typeof value !== "object") return value;
  for (const [key, child] of Object.entries(value)) {
    if (FORBIDDEN_FIELD.test(key)) throw new Error(`${path}.${key} must never cross a peer boundary.`);
    assertNoForbiddenFields(child, `${path}.${key}`);
  }
  return value;
}

const pick = (source, keys) => Object.fromEntries(keys.map((k) => [k, source[k]]));

export function stayRequest(r) {
  return assertNoForbiddenFields({
    check_in: r.checkIn, check_out: r.checkOut, party_size: r.partySize,
    accessibility_needs: r.accessibilityNeeds ?? [], accommodation_budget_idr: r.accommodationBudgetIdr,
  });
}

export function tourRequest(r) {
  const wants = new Set(r.tourPreferences ?? []);
  return assertNoForbiddenFields({
    tour_length: r.tourLength, date: r.checkIn, party_size: r.partySize,
    budget_idr: r.tourBudgetIdr,
    sunrise: wants.has("sunrise"), sunset: wants.has("sunset"), water: wants.has("water"), nature: wants.has("nature"),
  });
}

/** `itinerary` is the revised Samudra itinerary; only spot ids, times and day leave Pangandaran Hub. */
export function giftRequest(r, itinerary) {
  return assertNoForbiddenFields({
    date: r.checkIn,
    itinerary: itinerary.map((stop) => pick(stop, ["spotId", "start", "end", "day"])),
    party_size: r.partySize, gift_budget_idr: r.giftBudgetIdr,
    excluded_ingredients: r.excludedIngredients ?? [],
    listed_allergen_preferences: r.listedAllergenPreferences ?? [],
    min_shelf_life_days: r.minShelfLifeDays ?? 0, avoid_fragile: r.avoidFragile ?? false,
  });
}
