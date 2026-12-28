// Validates: Requirements 1, 10, 11, 12, 13 (Pangandaran Hub Open Local Commerce)
import assert from "node:assert/strict";
import test from "node:test";
import { page, result, run } from "./harness.mjs";
import { giftResult, stayResult, tourResult } from "./fixtures.mjs";

const wrap = (value) => `Here is what we found.\nRESULT_JSON: ${JSON.stringify(value)}`;
const base = { check_in: "2027-01-03", check_out: "2027-01-05", party_size: 4, package_budget_idr: 2000000, accommodation_budget_idr: 900000, tour_budget_idr: 600000, gift_budget_idr: 300000, tour_preferences: ["nature", "water", "sunset"], tour_length: "full-day" };
const full = () => ({ ...base, stay_result_json: wrap(stayResult()), tour_result_json: wrap(tourResult()), gifts_result_json: wrap(giftResult()) });

test("four local-only actions, none shared, with the right effects", async () => {
  const { definitions } = await page();
  assert.deepEqual(definitions.map((d) => [d.name, d.effect]), [["compose_package", "write"], ["get_disclosure_report", "read"], ["begin_reservation", "write"], ["record_reservation_outcome", "write"]]);
  for (const d of definitions) assert.equal(d.availability, undefined, d.name);
});

test("compose_package parses RESULT_JSON text and reproduces the frozen totals", async () => {
  const { registry, state } = await page();
  const r = await result(registry, "compose_package", full());
  assert.equal(r.ok, true);
  assert.equal(r.complete, true);
  assert.equal(r.traveler.totalIdr, 1520000);
  assert.equal(r.ardianovaRevenue.totalIdr, 102850);
  assert.ok(r.summary.some((l) => /Traveler total Rp 1\.520\.000/.test(l)));
  assert.equal(state.package.traveler.totalIdr, 1520000);
});

test("a declined peer and bad peer text give a partial package, never an invented offer", async () => {
  const { registry } = await page();
  const args = { ...full(), gifts_result_json: undefined, tour_result_json: "not json at all", peer_status: [{ kind: "gifts", status: "declined", reason: "The visitor declined." }] };
  delete args.gifts_result_json;
  const r = await result(registry, "compose_package", args);
  assert.equal(r.partial, true);
  assert.deepEqual(r.missing.map((m) => [m.kind, m.status]).sort(), [["gifts", "declined"], ["tour", "invalid"]]);
  assert.equal(r.traveler.subtotalIdr, 850000);
  assert.equal(r.tour, undefined);
});

test("bad dates are refused before anything changes", async () => {
  const { registry, state } = await page();
  const r = await result(registry, "compose_package", { ...full(), check_out: "2027-01-03" });
  assert.equal(r.ok, false);
  assert.equal(state.package, null);
});

test("the disclosure report states money flow, neutral ranking and exact fields sent", async () => {
  const { registry } = await page();
  assert.equal((await result(registry, "get_disclosure_report", {})).ok, false);
  await result(registry, "compose_package", full());
  const d = await result(registry, "get_disclosure_report", {});
  assert.equal(d.rankingUsesCommission, false);
  assert.equal(d.traveler.totalIdr, 1520000);
  assert.equal(d.businessAmounts.netIdr, 1417150);
  assert.ok(d.fieldsSentToPeers["pesisir-karya"].includes("itinerary"));
  assert.ok(!d.fieldsSentToPeers["teras-laut"].includes("itinerary"));
  assert.ok(d.neverSent.includes("provider key"));
  assert.equal(d.peerLinks.length, 3);
});

test("unknown outcome: begin, unknown, never repeat, reconcile with the existing reference", async () => {
  const { registry, state } = await page();
  assert.equal((await result(registry, "begin_reservation", {})).ok, false, "needs a package with a gift bundle");
  await result(registry, "compose_package", full());
  const begin = await result(registry, "begin_reservation", { simulate_lost_reply: true });
  assert.match(begin.requestId, /^demo-/);
  assert.equal(begin.expectedTotalIdr, 245000);
  assert.equal(begin.items[0].product_id, "banana-chips");
  assert.equal(state.ledger.get(begin.requestId).status, "proposed");
  assert.ok(!JSON.stringify(state.ledger.get(begin.requestId)).includes(begin.idempotencyKey), "the raw key is never stored");

  const unknown = await result(registry, "record_reservation_outcome", { request_id: begin.requestId, outcome: "unknown", reason: "Reply lost." });
  assert.equal(unknown.entry.status, "unknown");
  assert.equal(unknown.entry.attemptCount, 1);
  const again = await result(registry, "record_reservation_outcome", { request_id: begin.requestId, outcome: "committed", reference: "DEMO-PK-00001" });
  assert.equal(again.ok, false, "an unknown outcome cannot be recorded as a fresh commit");
  const reconciled = await result(registry, "record_reservation_outcome", { request_id: begin.requestId, outcome: "reconciled", reference: "DEMO-PK-00001" });
  assert.equal(reconciled.entry.status, "reconciled");
  assert.equal(reconciled.entry.bookingRef, "DEMO-PK-00001");
  assert.equal(reconciled.entry.attemptCount, 1, "the write was attempted exactly once");
});

test("normal commit, decline and invalid ledger requests", async () => {
  const { registry } = await page();
  await result(registry, "compose_package", full());
  const a = await result(registry, "begin_reservation", {});
  assert.match(a.requestId, /^req-/);
  assert.equal((await result(registry, "record_reservation_outcome", { request_id: a.requestId, outcome: "committed" })).ok, false, "a reference is required");
  assert.equal((await result(registry, "record_reservation_outcome", { request_id: a.requestId, outcome: "committed", reference: "DEMO-PK-00002" })).entry.status, "committed");
  const b = await result(registry, "begin_reservation", {});
  assert.equal((await result(registry, "record_reservation_outcome", { request_id: b.requestId, outcome: "declined" })).entry.status, "declined");
  assert.equal((await result(registry, "record_reservation_outcome", { request_id: "req-doesnotexist", outcome: "declined" })).ok, false);
  assert.equal((await result(registry, "record_reservation_outcome", { request_id: b.requestId, outcome: "reconciled", reference: "X" })).ok, false);
});
