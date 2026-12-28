import { readFile } from "node:fs/promises";

export const economics = JSON.parse(await readFile(new URL("../data/economics.json", import.meta.url), "utf8"));

const prov = (id, extra = {}) => ({ ownerBusinessId: id, sourceType: "demo-fixture", sourceUrl: null, version: "demo-contract-v1", updatedAt: "2026-12-27T00:00:00Z", validUntil: null, dataStatus: "synthetic", managedBy: "pangandaran_hub", verifiedByBusiness: false, ...extra });
export const source = (id, extra) => ({ businessId: id, businessName: id, fictionalDemo: true, notice: "Fictional demo.", provenance: prov(id, extra) });

export const request = {
  checkIn: "2027-01-03", checkOut: "2027-01-05", nights: 2, partySize: 4, tourLength: "full-day",
  packageBudgetIdr: 2000000, accommodationBudgetIdr: 900000, tourBudgetIdr: 600000, giftBudgetIdr: 300000,
  tourPreferences: ["nature", "water", "sunset"], accessibilityNeeds: [],
  excludedIngredients: ["peanut"], listedAllergenPreferences: ["peanut"], minShelfLifeDays: 7, avoidFragile: true,
};

export const stayResult = (extra) => ({
  ok: true, source: source("teras-laut", extra),
  options: [
    { roomId: "family-courtyard", roomName: "Family Courtyard Room", available: true, nights: 2, roomQty: 1, totalIdr: 850000 },
    { roomId: "garden-twin", roomName: "Garden Twin Room", available: true, nights: 2, roomQty: 2, totalIdr: 1300000 },
    { roomId: "sea-breeze-suite", roomName: "Sea Breeze Suite", available: true, nights: 2, roomQty: 2, totalIdr: 2200000 },
  ],
  recommended: { roomId: "family-courtyard", roomName: "Family Courtyard Room", available: true, nights: 2, roomQty: 1, totalIdr: 850000 },
  unmet: [],
});

export const tourResult = (extra, over = {}) => ({
  ok: true, source: source("samudra-tours", extra), status: "checked",
  itinerary: [
    { spotId: "cagar-alam", activityId: "cagar-walk", start: "13:30", end: "15:30", day: 1, type: "land" },
    { spotId: "pantai-timur", activityId: "timur-warung", start: "15:38", end: "16:38", day: 1, type: "land" },
    { spotId: "pantai-barat", activityId: "barat-sunset", start: "17:18", end: "18:18", day: 1, type: "land" },
  ],
  swaps: [{ from: "timur-watersports", to: "timur-warung", reasons: [{ metric: "tideLevelM", value: 2.2, threshold: 2 }], text: "Swapped watersports: tide level 2.2 m is at or above the 2 m limit." }],
  estimate: { totalIdr: 400000, lines: [{ item: "Local guide", qty: 1, unitIdr: 300000, totalIdr: 300000 }] },
  notice: "Conditions are simulated.", ...over,
});

export const giftResult = (extra) => ({
  ok: true, source: source("pesisir-karya", extra),
  bundle: { id: "route-bundle", totalIdr: 245000, items: [{ productId: "banana-chips", qty: 1, totalIdr: 65000 }], pickup: { pickupId: "pantai-barat-coop-counter", start: "18:18", end: "18:28" } },
  excluded: [], warning: "Not proof of allergen safety.", unmet: [],
});

export const okOutcomes = (extra) => ({
  stay: { status: "ok", result: stayResult(extra), origin: "http://127.0.0.1:8091" },
  tour: { status: "ok", result: tourResult(extra), origin: "http://127.0.0.1:8092" },
  gifts: { status: "ok", result: giftResult(extra), origin: "http://127.0.0.1:8093" },
});
