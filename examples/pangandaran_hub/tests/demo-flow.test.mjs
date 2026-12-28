// Validates: Requirements 3, 9, 10, 11, 12 (Pangandaran Hub Open Local Commerce): the zero-API scripted
// model drives the real networks and the real action code of all four sites.
import assert from "node:assert/strict";
import test from "node:test";
import { LlmClient } from "../runtime/llm.js";
import { DEMO_LABEL, DEMO_PROMPT, DEMO_RESERVE_PROMPT } from "../js/demo-script.js";
import { disableDemoModel, enableDemoModel, identifyAgent, isDemoModelOn, nextStep } from "../js/demo-model.js";
import { BlockedRequestError, installRequestGuard } from "../js/request-guard.js";
import { assertNoForbiddenFields } from "../js/requests.js";
import { createWorld } from "./orchestrator.mjs";

const noNetwork = () => { const real = globalThis.fetch; globalThis.fetch = async (u) => { throw new Error(`Unexpected network request: ${u}`); }; return () => { globalThis.fetch = real; }; };

test("the full guided flow runs all nine agents in order and reproduces the frozen totals, with zero network requests", async () => {
  const restore = noNetwork();
  try {
    const world = await createWorld();
    const answer = await world.chat(DEMO_PROMPT);
    assert.deepEqual(world.runs, ["travel_concierge", "stay_advisor", "itinerary_agent", "safety_agent", "pricing_agent", "gift_advisor", "package_composer"]);
    const p = world.state().package;
    assert.equal(p.complete, true);
    assert.equal(p.stay.room.roomId, "family-courtyard");
    assert.equal(p.stay.room.totalIdr, 850000);
    assert.equal(p.tour.swaps.length >= 1, true, "the high-tide day swaps a water activity");
    assert.ok(p.tour.swaps.some((s) => s.reasons.some((r) => r.metric === "tideLevelM")));
    assert.equal(p.tour.estimate.totalIdr, 400000);
    assert.equal(p.gifts.bundle.totalIdr, 245000);
    assert.equal(p.gifts.bundle.pickup.pickupId, "pantai-barat-coop-counter");
    assert.equal(p.traveler.totalIdr, 1520000);
    assert.equal(p.traveler.remainingIdr, 480000);
    assert.equal(p.ardianovaRevenue.totalIdr, 102850);
    assert.equal(p.disclosure.rankingUsesCommission, false);
    assert.match(answer, /Traveler total Rp 1\.520\.000/);
    assert.match(answer, new RegExp(DEMO_LABEL));
  } finally { restore(); }
});

test("each peer receives exactly its allowlisted fields and nothing private", async () => {
  const world = await createWorld();
  await world.chat(DEMO_PROMPT);
  const sent = Object.fromEntries(world.peerRequests.map((r) => [r.kind, JSON.parse(r.request)]));
  assert.deepEqual(Object.keys(sent).sort(), ["gifts", "stay", "tour"]);
  assert.deepEqual(Object.keys(sent.stay).sort(), ["accessibility_needs", "accommodation_budget_idr", "check_in", "check_out", "party_size"]);
  assert.deepEqual(Object.keys(sent.tour).sort(), ["budget_idr", "date", "nature", "party_size", "sunrise", "sunset", "tour_length", "water"]);
  assert.deepEqual(Object.keys(sent.gifts.itinerary[0]).sort(), ["day", "end", "spotId", "start"]);
  for (const [kind, request] of Object.entries(sent)) assert.doesNotThrow(() => assertNoForbiddenFields(request), kind);
  assert.doesNotMatch(JSON.stringify(sent.stay) + JSON.stringify(sent.tour), /peanut|gift|shelf/i);
  assert.doesNotMatch(JSON.stringify(sent.gifts), /accommodation|tour_length|check_out|1520000/);
  assert.ok(world.peerRequests[0].request.length < 400, "the consent card preview shows the essential fields first");
});

test("every model call is labelled scripted, with no provider and no key", async () => {
  const world = await createWorld();
  const events = [];
  world.trace.addEventListener("event", (e) => events.push(e.detail));
  await world.chat(DEMO_PROMPT);
  const ends = events.filter((e) => e.kind === "model_call" && e.phase === "end");
  assert.ok(ends.length >= 20);
  for (const e of ends) { assert.equal(e.mock, true); assert.equal(e.respModel, "deterministic-demo-v1"); assert.equal(e.routeKind, "local-script"); assert.equal(e.label, DEMO_LABEL); }
  for (const e of events.filter((x) => x.kind === "model_call" && x.phase === "start")) { assert.match(e.keySource, /none/); assert.match(e.routerHost, /scripted/); }
});

test("an arbitrary prompt is refused and points to Live AI", async () => {
  const world = await createWorld();
  const answer = await world.chat("Plan me a trip to Bali with a jetpack.");
  assert.match(answer, /Live AI/);
  assert.deepEqual(world.runs, ["travel_concierge"]);
  assert.equal(world.peerRequests.length, 0);
});

test("a declined gift peer leaves a useful partial package without inventing gifts", async () => {
  const world = await createWorld({ declinePeers: ["gifts"] });
  const answer = await world.chat(DEMO_PROMPT);
  const p = world.state().package;
  assert.equal(p.partial, true);
  assert.equal(p.gifts, undefined);
  assert.deepEqual(p.missing.map((m) => [m.kind, m.status]), [["gifts", "declined"]]);
  assert.equal(p.traveler.subtotalIdr, 1250000);
  assert.match(answer, /Missing: Pesisir Karya/);
});

test("a declined stay peer does not stop the tour and gifts", async () => {
  const world = await createWorld({ declinePeers: ["stay"] });
  await world.chat(DEMO_PROMPT);
  const p = world.state().package;
  assert.equal(p.stay, undefined);
  assert.ok(p.tour && p.gifts);
  assert.equal(p.missing[0].kind, "stay");
});

test("a declined tour peer means gifts are not requested without an itinerary", async () => {
  const world = await createWorld({ declinePeers: ["tour"] });
  await world.chat(DEMO_PROMPT);
  assert.equal(world.peerRequests.some((r) => r.kind === "gifts"), false);
  const p = world.state().package;
  assert.deepEqual(p.missing.map((m) => m.kind).sort(), ["gifts", "tour"]);
  assert.ok(p.stay);
});

test("reservation: the reply is lost after the order is saved, then reconciled without a second write", async () => {
  const world = await createWorld();
  await world.chat(DEMO_PROMPT);
  const answer = await world.chat(DEMO_RESERVE_PROMPT);
  assert.deepEqual(world.runs.slice(7), ["travel_concierge", "transaction_coordinator", "gift_advisor", "order_reconciler"]);
  assert.equal(world.orders.count(), 1, "exactly one order was written");
  const [entry] = [...world.state().ledger.entries.values()];
  assert.equal(entry.status, "reconciled");
  assert.equal(entry.attemptCount, 1, "the write was attempted once");
  assert.match(entry.bookingRef, /^DEMO-PK-/);
  assert.match(answer, /resolved by a status read, never by a second write/);
  assert.doesNotMatch(JSON.stringify(entry), /idempotencyKey"/);
});

test("reservation without a package is refused before any peer is contacted", async () => {
  const world = await createWorld();
  const answer = await world.chat(DEMO_RESERVE_PROMPT);
  assert.match(answer, /Refused|no gift bundle/i);
  assert.equal(world.orders.count(), 0);
  assert.equal(world.peerRequests.length, 0);
});

test("agents are recognised from their instructions and unknown tools are never called", () => {
  assert.equal(identifyAgent("You are the travel concierge on the Pangandaran Hub website."), "travel_concierge");
  assert.equal(identifyAgent("something else"), null);
  const messages = [{ role: "system", content: "You are the stay advisor for Teras Laut Guesthouse." }, { role: "user", content: "{}" }];
  assert.match(nextStep(messages, [{ function: { name: "website_other" } }]).text, /not offered/);
  assert.match(nextStep([{ role: "system", content: "?" }, { role: "user", content: "x" }]).text, /does not recognise/);
});

test("the model can be switched on and off without losing the real client", () => {
  const original = LlmClient.prototype.chat;
  enableDemoModel(LlmClient);
  enableDemoModel(LlmClient);
  assert.ok(isDemoModelOn(LlmClient));
  assert.notEqual(LlmClient.prototype.chat, original);
  disableDemoModel(LlmClient);
  assert.equal(LlmClient.prototype.chat, original);
  assert.equal(isDemoModelOn(LlmClient), false);
});

test("the request guard allows only the four demo origins and records the rest as blocked", async () => {
  const fake = { calls: [], fetch: async (u) => { fake.calls.push(String(u)); return "ok"; }, location: { href: "http://127.0.0.1:8090/" } };
  const allowed = ["http://127.0.0.1:8090", "http://127.0.0.1:8091", "http://127.0.0.1:8092", "http://127.0.0.1:8093"];
  const guard = installRequestGuard({ allowedOrigins: allowed, target: fake });
  await fake.fetch("data/economics.json");
  await fake.fetch("http://127.0.0.1:8093/agent-manifest.json");
  await assert.rejects(fake.fetch("https://api.groq.com/openai/v1/chat/completions"), BlockedRequestError);
  await assert.rejects(fake.fetch("https://fonts.googleapis.com/css"), BlockedRequestError);
  assert.deepEqual(guard.blocked, ["https://api.groq.com", "https://fonts.googleapis.com"]);
  assert.equal(fake.calls.length, 2);
  guard.uninstall();
  assert.equal(await fake.fetch("https://anywhere.example/"), "ok");
});

test("if a status read cannot find the order, the ledger stays unknown and nothing is reconciled or repeated", async () => {
  const { nextStep } = await import("../js/demo-model.js");
  const system = { role: "system", content: "You make simulated reservations for the Pangandaran Hub website." };
  const call = (id, name) => ({ role: "assistant", content: null, tool_calls: [{ id, type: "function", function: { name, arguments: "{}" } }] });
  const begin = { requestId: "demo-abc12345", idempotencyKey: "k", items: [], pickupLocationId: "p", pickupDate: "2027-01-03", expectedTotalIdr: 1, simulateLostReply: true, ok: true };
  const peerReply = { cruse: 1, text: `Unknown.\nRESULT_JSON: ${JSON.stringify({ status: "unknown", wasUnknown: true, reference: null, requestId: begin.requestId })}` };
  const unknownRecorded = { status: "succeeded", result: { ok: true, entry: { status: "unknown" } } };
  const base = [system, { role: "user", content: "simulate_lost_reply=true" },
    call("a", "website_begin_reservation"), { role: "tool", tool_call_id: "a", name: "website_begin_reservation", content: JSON.stringify({ status: "succeeded", result: begin }) },
    call("b", "pesisir_karya_umkm"), { role: "tool", tool_call_id: "b", name: "pesisir_karya_umkm", content: JSON.stringify(peerReply) }];
  const first = nextStep(base);
  assert.equal(first.arguments.outcome, "unknown");
  const second = nextStep([...base, call("c", "website_record_reservation_outcome"), { role: "tool", tool_call_id: "c", name: "website_record_reservation_outcome", content: JSON.stringify(unknownRecorded) }]);
  assert.match(second.text, /still unknown/);
  assert.match(second.text, /Nothing was sent again/);
  assert.equal(second.tool, undefined);
});
