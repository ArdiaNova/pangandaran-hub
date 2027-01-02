// Validates: Requirement 9, 10 (ArdiaNova Open Local Commerce): the package uses each business's
// own action results, and only a price computed for the safety-checked route.
import assert from "node:assert/strict";
import test from "node:test";
import { PeerReceipts } from "../js/peer-receipts.js";
const PEERS = { stay: { origin: "https://stay.example" }, tour: { origin: "https://tour.example" }, gifts: { origin: "https://gifts.example" } };
const stop = (spotId, activityId) => ({ spotId, activityId, start: "13:30", end: "15:30", day: 1 });
function fakeRegistry(results) {
  return { execute: async (plan) => plan.map(({ entry }) => (results[entry.name] instanceof Error ? { status: "unknown", error: "x" } : { status: "succeeded", result: results[entry.name] })) };
}
const run = (registry, origin, name, args = {}) => registry.execute([{ entry: { base: `${origin}/net`, name }, args }], async () => true, "t");
test("receipts from business origins are recorded; others are ignored", async () => {
  PeerReceipts.reset();
  const registry = fakeRegistry({ quote_stay: { ok: true, source: { businessId: "teras-laut" } }, other: { ok: true } });
  PeerReceipts.watch(registry, Object.values(PEERS).map((p) => p.origin));
  await run(registry, PEERS.stay.origin, "quote_stay");
  await run(registry, "https://evil.example", "quote_stay");
  assert.equal(PeerReceipts.resultFor("stay", PEERS).source.businessId, "teras-laut");
  assert.equal(PeerReceipts.seen.has("https://evil.example"), false);
});
test("a failed or unknown call is not recorded", async () => {
  PeerReceipts.reset();
  const registry = fakeRegistry({ recommend_bundle: new Error("lost") });
  PeerReceipts.watch(registry, [PEERS.gifts.origin]);
  await run(registry, PEERS.gifts.origin, "recommend_bundle");
  assert.equal(PeerReceipts.resultFor("gifts", PEERS), null);
});
test("the tour uses a price only when it was computed for the safety-checked route", async () => {
  PeerReceipts.reset();
  const checked = [stop("cagar-alam", "walk"), stop("pantai-timur", "warung")];
  const registry = fakeRegistry({ apply_safety_check: { ok: true, source: { businessId: "samudra-tours" }, status: "checked", itinerary: checked, swaps: [{ text: "swap" }] }, estimate_price: { ok: true, totalIdr: 400000 } });
  PeerReceipts.watch(registry, [PEERS.tour.origin]);
  await run(registry, PEERS.tour.origin, "apply_safety_check", { itinerary: [stop("cagar-alam", "walk"), stop("pantai-timur", "jet-ski")] });
  await run(registry, PEERS.tour.origin, "estimate_price", { itinerary: [stop("cagar-alam", "walk"), stop("pantai-timur", "jet-ski")] });
  assert.equal(PeerReceipts.resultFor("tour", PEERS), null, "priced the unchecked route: no tour result");
  await run(registry, PEERS.tour.origin, "estimate_price", { itinerary: checked });
  const tour = PeerReceipts.resultFor("tour", PEERS);
  assert.equal(tour.estimate.totalIdr, 400000);
  assert.equal(tour.swaps.length, 1);
  assert.equal(tour.source.businessId, "samudra-tours");
});
test("a refused safety check is passed on as refused", async () => {
  PeerReceipts.reset();
  const registry = fakeRegistry({ apply_safety_check: { ok: false, reason: "conditions unknown" } });
  PeerReceipts.watch(registry, [PEERS.tour.origin]);
  await run(registry, PEERS.tour.origin, "apply_safety_check");
  assert.deepEqual(PeerReceipts.resultFor("tour", PEERS), { ok: false, reason: "conditions unknown" });
});
