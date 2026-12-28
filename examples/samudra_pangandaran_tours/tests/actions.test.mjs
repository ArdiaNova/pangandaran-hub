// Example tests for the Site_Actions: registration, bridge sharing, confirmation and state hand-off.
// Validates: Requirements 6.9, 6.10, 6.11, 7.5, 8.9, 8.10, 9.5
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { SiteHarness } from "./site_harness.mjs";
import { readFileSync as __readOrigins } from "node:fs";
const HUB_ORIGINS = (() => { const o = JSON.parse(__readOrigins(new URL("../../pangandaran_hub/origins.json", import.meta.url), "utf8")); return [o.dev.hub, o.prod.hub]; })();
const isHubOnly = (list) => Array.isArray(list) && list.length === 1 && HUB_ORIGINS.includes(list[0]);

const SIX = ["apply_safety_check", "confirm_booking", "estimate_price", "get_conditions", "get_spots", "plan_itinerary"];

test("registers the six actions, all local-only, with booking irreversible", async () => {
  const { definitions } = await SiteHarness.page();
  assert.deepEqual(definitions.map((d) => d.name).sort(), SIX);
  for (const d of definitions) assert.equal(d.availability, undefined, d.name);
  assert.equal(definitions.find((d) => d.name === "confirm_booking").effect, "irreversible");
  for (const name of ["get_spots", "get_conditions", "estimate_price"]) {
    assert.equal(definitions.find((d) => d.name === name).effect, "read", name);
  }
});

test("the transport enum matches the price catalogue", async () => {
  const { definitions } = await SiteHarness.page();
  const prices = JSON.parse(await readFile(new URL("../data/prices.json", import.meta.url), "utf8"));
  const enumValues = definitions.find((d) => d.name === "estimate_price").inputSchema.properties.transport.enum;
  assert.deepEqual(enumValues, prices.transport.map((t) => t.id));
});

test("the bridge shares five stateless reads and never the booking", async () => {
  const { definitions } = await SiteHarness.bridge();
  assert.deepEqual(definitions.map((d) => d.name).sort(), ["apply_safety_check", "estimate_price", "get_conditions", "get_spots", "plan_itinerary"]);
  for (const d of definitions) {
    assert.equal(d.availability, "bridge");
    assert.equal(d.effect, "read");
    assert.ok(isHubOnly(d.callerOrigins), d.name);
  }
  const { SiteActions } = await import("../site-actions.js");
  assert.deepEqual([...SiteActions.SHARED_ON_BRIDGE].sort(), definitions.map((d) => d.name).sort());
  assert.ok(!SiteActions.SHARED_ON_BRIDGE.includes("confirm_booking"));
});

test("the stateless bridge completes plan, high-tide safety swap and pricing without TourState", async () => {
  const { registry } = await SiteHarness.bridge();
  const date = SiteHarness.dayFromToday(2);
  const plan = await SiteHarness.result(registry, "plan_itinerary", {
    tour_length: "full-day", date, water: true, nature: true, sunset: true, party_size: 4,
  });
  assert.equal(plan.ok, true);
  assert.equal(plan.source.provenance.dataStatus, "synthetic");
  assert.equal(plan.source.businessId, "samudra-tours");
  const stops = plan.itinerary.map(({ spot, activity, type, ...stop }) => stop);
  const safety = await SiteHarness.result(registry, "apply_safety_check", { itinerary: stops, date });
  assert.equal(safety.status, "checked");
  assert.equal(safety.source.dataset, "safety");
  assert.ok(safety.swaps.length >= 1);
  assert.ok(safety.swaps.some((swap) => swap.reasons.some((reason) => reason.metric === "tideLevelM")));
  const revised = safety.itinerary.map(({ spot, activity, type, ...stop }) => stop);
  const price = await SiteHarness.result(registry, "estimate_price", { itinerary: revised, party_size: 4, transport: "none" });
  assert.equal(price.totalIdr, 400000);
  assert.equal(price.source.dataset, "prices");
  assert.equal(price.safetyChecked, undefined, "bridge pricing has no visitor TourState");
});

test("bridge read schemas exactly match the page action schemas", async () => {
  const page = await SiteHarness.page();
  const bridge = await SiteHarness.bridge();
  for (const name of ["get_spots", "plan_itinerary", "get_conditions", "apply_safety_check", "estimate_price"]) {
    assert.deepEqual(
      bridge.definitions.find((d) => d.name === name).inputSchema,
      page.definitions.find((d) => d.name === name).inputSchema,
      name,
    );
  }
});

test("get_spots and get_conditions return page data", async () => {
  const { registry } = await SiteHarness.page();
  const spots = await SiteHarness.result(registry, "get_spots", {});
  assert.equal(spots.spots.length, 6);
  const covered = await SiteHarness.result(registry, "get_conditions", { date: SiteHarness.dayFromToday(2) });
  assert.equal(covered.covered, true);
  assert.equal(covered.readings[0].tideState, "high");
  const unknown = await SiteHarness.result(registry, "get_conditions", { date: "2001-01-01" });
  assert.equal(unknown.covered, false);
  assert.match(unknown.notice, /check local conditions/i);
});

async function planHighTideTrip(registry) {
  const date = SiteHarness.dayFromToday(2);
  const plan = await SiteHarness.result(registry, "plan_itinerary", {
    tour_length: "full-day", date, water: true, party_size: 4,
  });
  return { date, plan };
}

test("state hand-off: plan, safety swap, price, then a confirmed booking", async () => {
  const { registry, state } = await SiteHarness.page();
  const { date, plan } = await planHighTideTrip(registry);
  assert.equal(plan.ok, true);
  assert.equal(state.safetyStatus, "unchecked");
  assert.ok(plan.itinerary.some((s) => s.type === "water"));
  const planned = state.itinerary.map((s) => ({ ...s }));

  const safety = await SiteHarness.result(registry, "apply_safety_check", { itinerary: planned, date });
  assert.equal(safety.status, "checked");
  assert.ok(safety.swaps.length > 0, "high-tide day swaps a water activity");
  assert.ok(safety.itinerary.every((s) => s.type === "land" || !safety.swaps.some((w) => w.from === s.activityId)));
  assert.equal(state.safetyStatus, "checked");
  assert.deepEqual(state.swaps, safety.swaps);

  const price = await SiteHarness.result(registry, "estimate_price", { itinerary: state.itinerary, party_size: 4, transport: "car" });
  assert.equal(price.safetyChecked, true);
  assert.equal(state.estimate.totalIdr, price.totalIdr);

  const receipt = await SiteHarness.run(registry, "confirm_booking", { expected_total_idr: price.totalIdr });
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.result.ok, true);
  assert.match(receipt.result.booking.ref, /^ABT-/);
  assert.equal(state.booking.ref, receipt.result.booking.ref);
  assert.equal(state.booking.simulated, true);
});

test("declining the confirmation creates no booking", async () => {
  const { registry, state } = await SiteHarness.page();
  const { date } = await planHighTideTrip(registry);
  await SiteHarness.result(registry, "apply_safety_check", { itinerary: state.itinerary, date });
  const price = await SiteHarness.result(registry, "estimate_price", { itinerary: state.itinerary, party_size: 4 });
  const receipts = await SiteHarness.run(registry, "confirm_booking", { expected_total_idr: price.totalIdr }, SiteHarness.decline);
  assert.equal(receipts, null);
  assert.equal(state.booking, null);
});

test("booking is refused before the safety check, and after a new plan", async () => {
  const { registry, state } = await SiteHarness.page();
  const { date } = await planHighTideTrip(registry);
  const early = await SiteHarness.result(registry, "estimate_price", { itinerary: state.itinerary, party_size: 4 });
  assert.equal(early.safetyChecked, false);
  let refused = await SiteHarness.result(registry, "confirm_booking", { expected_total_idr: early.totalIdr });
  assert.equal(refused.ok, false);
  assert.match(refused.reason, /safety-checked/);
  assert.equal(state.booking, null);

  await SiteHarness.result(registry, "apply_safety_check", { itinerary: state.itinerary, date });
  await SiteHarness.result(registry, "plan_itinerary", { tour_length: "half-day" });
  refused = await SiteHarness.result(registry, "confirm_booking", { expected_total_idr: 0 });
  assert.equal(refused.ok, false);
  assert.equal(state.safetyStatus, "unchecked");
});

test("an unknown date is not marked checked", async () => {
  const { registry, state } = await SiteHarness.page();
  await SiteHarness.result(registry, "plan_itinerary", { tour_length: "half-day", date: "2001-01-01" });
  const result = await SiteHarness.result(registry, "apply_safety_check", { itinerary: state.itinerary, date: "2001-01-01" });
  assert.equal(result.status, "unknown");
  assert.equal(state.safetyStatus, "unknown");
});

test("a stale total is refused", async () => {
  const { registry, state } = await SiteHarness.page();
  const { date } = await planHighTideTrip(registry);
  await SiteHarness.result(registry, "apply_safety_check", { itinerary: state.itinerary, date });
  const price = await SiteHarness.result(registry, "estimate_price", { itinerary: state.itinerary, party_size: 2 });
  const refused = await SiteHarness.result(registry, "confirm_booking", { expected_total_idr: price.totalIdr + 1 });
  assert.equal(refused.ok, false);
  assert.equal(state.booking, null);
});

test("bad input is refused with a reason before anything changes", async () => {
  const { registry, state } = await SiteHarness.page();
  const bad = await SiteHarness.result(registry, "estimate_price", {
    itinerary: [{ spotId: "nowhere", activityId: "x", start: "10:00", end: "11:00", day: 1 }], party_size: 2,
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.field, "itinerary");
  const time = await SiteHarness.result(registry, "plan_itinerary", { start_time: "8am" });
  assert.equal(time.ok, false);
  assert.deepEqual(state.itinerary, []);
});

test("an over-budget request reports the overage and a cheaper option", async () => {
  const { registry } = await SiteHarness.page();
  const plan = await SiteHarness.result(registry, "plan_itinerary", { tour_length: "full-day" });
  const price = await SiteHarness.result(registry, "estimate_price", { itinerary: plan.itinerary.map(({ spot, activity, type, ...s }) => s), party_size: 4, transport: "car", budget_idr: 1000000 });
  assert.ok(price.overBudgetIdr > 0);
  assert.ok(price.suggestion);
});
