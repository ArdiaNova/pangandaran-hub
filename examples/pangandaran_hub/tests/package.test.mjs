// Validates: Requirements 1, 5, 10, 11 (Pangandaran Hub Open Local Commerce)
import assert from "node:assert/strict";
import test from "node:test";
import fc from "fast-check";
import { calculateEconomics } from "../js/economics.js";
import { composePackage } from "../js/package.js";
import { rankOptions } from "../js/ranking.js";
import { economics, giftResult, okOutcomes, request, stayResult, tourResult } from "./fixtures.mjs";

const compose = (outcomes = okOutcomes(), eco = economics, req = request, now) => composePackage({ request: req, outcomes, economics: eco, now });

test("fixed demo package matches the frozen contract totals", () => {
  const p = compose();
  assert.equal(p.complete, true);
  assert.deepEqual(p.lines.map((l) => l.totalIdr), [850000, 400000, 245000]);
  assert.equal(p.traveler.subtotalIdr, 1495000);
  assert.equal(p.traveler.coordinationFeeIdr, 25000);
  assert.equal(p.traveler.totalIdr, 1520000);
  assert.equal(p.traveler.remainingIdr, 480000);
  assert.equal(p.traveler.overBudgetIdr, 0);
  assert.deepEqual(p.ardianovaRevenue.commissions.map((c) => c.commissionIdr), [42500, 28000, 7350]);
  assert.equal(p.ardianovaRevenue.commissionTotalIdr, 77850);
  assert.equal(p.ardianovaRevenue.totalIdr, 102850);
  assert.equal(p.businessAmounts.grossIdr, 1495000);
  assert.equal(p.businessAmounts.netIdr, 1417150);
});

test("every section names its source business, data status and manager", () => {
  const p = compose();
  for (const key of ["stay", "tour", "gifts"]) {
    assert.ok(p[key].source.businessName, key);
    assert.equal(p[key].source.dataStatus, "synthetic");
    assert.equal(p[key].source.managedBy, "pangandaran_hub");
  }
  assert.equal(p.tour.swaps.length, 1);
  assert.equal(p.tour.safetyChecked, true);
  assert.equal(p.gifts.bundle.pickup.pickupId, "pantai-barat-coop-counter");
});

test("the cheapest sufficient room wins on visible criteria, and alternatives are listed", () => {
  const p = compose();
  assert.equal(p.stay.room.roomId, "family-courtyard");
  assert.deepEqual(p.stay.alternatives.map((a) => a.roomId).sort(), ["garden-twin", "sea-breeze-suite"]);
  assert.ok(p.stay.score.total >= p.stay.alternatives[0].total);
  assert.equal(p.stay.score.commissionUsed, false);
  assert.equal(p.disclosure.rankingUsesCommission, false);
});

test("Property: commission rates never change ranking, scores or selection", () => {
  fc.assert(fc.property(
    fc.array(fc.double({ min: 0, max: 100, noNaN: true }), { minLength: 3, maxLength: 3 }),
    fc.array(fc.integer({ min: 0, max: 500000 }), { minLength: 3, maxLength: 3 }),
    (rates, fixed) => {
      const changed = { ...economics, commissions: economics.commissions.map((c, i) => ({ ...c, ratePct: rates[i], fixedIdr: fixed[i] })) };
      const a = compose(), b = compose(okOutcomes(), changed);
      assert.deepEqual(b.scores, a.scores);
      assert.equal(b.stay.room.roomId, a.stay.room.roomId);
      assert.deepEqual(b.stay.alternatives, a.stay.alternatives);
      assert.equal(b.traveler.totalIdr, a.traveler.totalIdr, "commission is never added to the traveler total");
    },
  ), { numRuns: 200 });
});

test("Property: commission fields on offers cannot enter the score", () => {
  fc.assert(fc.property(
    fc.array(fc.record({ id: fc.string({ minLength: 1, maxLength: 6 }), total: fc.integer({ min: 0, max: 3000000 }), rate: fc.double({ min: 0, max: 100, noNaN: true }) }), { minLength: 1, maxLength: 8 }),
    (rows) => {
      const make = (withCommission) => rows.map((r, i) => ({ businessId: "teras-laut", optionId: `${r.id}-${i}`, available: true, totalIdr: r.total, routeConvenience: 1, preferenceMatches: 1, preferenceTotal: 1, accessibilityMatches: 0, accessibilityTotal: 0, ...(withCommission ? { commissionRatePct: r.rate, commissionIdr: r.rate * 1000 } : {}) }));
      const cfg = { budgetIdr: 1500000, weights: economics.weights };
      const plain = rankOptions(make(false), cfg), tagged = rankOptions(make(true), cfg);
      assert.deepEqual(tagged.map((o) => [o.optionId, o.score.total]), plain.map((o) => [o.optionId, o.score.total]));
      assert.ok(tagged.every((o) => o.score.commissionUsed === false));
    },
  ), { numRuns: 200 });
});

test("Property: money arithmetic closes for any commission terms and amounts", () => {
  fc.assert(fc.property(
    fc.array(fc.integer({ min: 0, max: 5000000 }), { minLength: 1, maxLength: 3 }),
    fc.integer({ min: 0, max: 100000 }),
    fc.array(fc.integer({ min: 0, max: 30 }), { minLength: 3, maxLength: 3 }),
    (amounts, fee, rates) => {
      const ids = ["teras-laut", "samudra-tours", "pesisir-karya"];
      const lines = amounts.map((totalIdr, i) => ({ businessId: ids[i], label: "x", totalIdr }));
      const commissions = ids.map((businessId, i) => ({ businessId, ratePct: rates[i], fixedIdr: 0, basis: "selected-line-gross", simulated: true }));
      const m = calculateEconomics({ lines, coordinationFeeIdr: fee, commissions });
      assert.equal(m.travelerTotalIdr, m.peerGrossIdr + fee);
      assert.equal(m.peerNetIdr + m.commissionTotalIdr, m.peerGrossIdr);
      assert.equal(m.ardianovaRevenueIdr, fee + m.commissionTotalIdr);
      assert.equal(m.commissions.reduce((s, c) => s + c.commissionIdr, 0), m.commissionTotalIdr);
    },
  ), { numRuns: 200 });
});

test("a declined peer gives a useful partial package without inventing an offer", () => {
  const outcomes = okOutcomes();
  outcomes.gifts = { status: "declined", reason: "The visitor declined contact with Pesisir Karya." };
  const p = compose(outcomes);
  assert.equal(p.partial, true);
  assert.equal(p.complete, false);
  assert.equal(p.gifts, undefined);
  assert.deepEqual(p.missing.map((m) => [m.businessId, m.status]), [["pesisir-karya", "declined"]]);
  assert.equal(p.traveler.subtotalIdr, 1250000);
  assert.equal(p.traveler.totalIdr, 1275000);
  assert.equal(p.ardianovaRevenue.commissions.length, 2);
});

test("an unavailable or never-contacted peer is reported, and no peers means no fee", () => {
  const none = compose({});
  assert.equal(none.lines.length, 0);
  assert.equal(none.traveler.totalIdr, 0);
  assert.equal(none.ardianovaRevenue.totalIdr, 0);
  assert.equal(none.missing.length, 3);
  const out = okOutcomes();
  out.tour = { status: "unavailable", reason: "Samudra could not be reached." };
  assert.equal(compose(out).missing[0].status, "unavailable");
});

test("stale data is excluded rather than silently recommended", () => {
  const stale = okOutcomes();
  stale.stay.result = stayResult({ dataStatus: "live", validUntil: "2026-12-01T00:00:00Z" });
  const p = compose(stale, economics, request, new Date("2027-01-01T00:00:00Z"));
  assert.equal(p.stay, undefined);
  assert.equal(p.missing[0].status, "stale");
  assert.match(p.missing[0].reason, /expired/);
  const marked = okOutcomes();
  marked.gifts.result = giftResult({ dataStatus: "stale" });
  assert.equal(compose(marked).missing[0].status, "stale");
});

test("malformed or misattributed peer results are refused", () => {
  const bad = okOutcomes();
  bad.tour.result = tourResult(undefined, { estimate: { totalIdr: "400000" } });
  assert.equal(compose(bad).missing[0].status, "invalid");
  const wrong = okOutcomes();
  wrong.stay.result = { ...stayResult(), source: { ...stayResult().source, businessId: "someone-else" } };
  assert.equal(compose(wrong).missing[0].status, "invalid");
  const noProv = okOutcomes();
  noProv.gifts.result = { ok: true, source: { businessId: "pesisir-karya" }, bundle: null };
  assert.equal(compose(noProv).missing[0].status, "stale");
  const refused = okOutcomes();
  refused.stay.result = { ok: false, reason: "No rooms." };
  assert.equal(compose(refused).missing[0].status, "refused");
});

test("an unchecked tour makes the package a draft, never complete", () => {
  const out = okOutcomes();
  out.tour.result = tourResult(undefined, { status: "unknown" });
  const p = compose(out);
  assert.equal(p.draft, true);
  assert.equal(p.complete, false);
  assert.match(p.draftReasons[0], /not safety-checked/);
});

test("no matching room or bundle is reported as unmet with the owner's reason", () => {
  const out = okOutcomes();
  out.stay.result = { ...stayResult(), options: [], recommended: null, unmet: ["No room option meets every date, capacity and accessibility constraint."] };
  out.gifts.result = { ...giftResult(), bundle: null, unmet: ["No product bundle meets the stock, budget, product and route-pickup constraints."] };
  const p = compose(out);
  assert.deepEqual(p.missing.map((m) => m.status), ["unmet", "unmet"]);
  assert.match(p.missing[0].reason, /No room/);
  assert.equal(p.lines.length, 1);
});

test("an over-budget package reports the exact overage", () => {
  const p = compose(okOutcomes(), economics, { ...request, packageBudgetIdr: 1000000 });
  assert.equal(p.traveler.overBudgetIdr, 520000);
  assert.equal(p.traveler.remainingIdr, 0);
});
