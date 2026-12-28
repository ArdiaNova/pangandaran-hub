// Integration tests: the real runtime, network file, page actions and page state, driven by a
// scripted model that plays the three agents for each Quick Try chip. No provider is called.
// Validates: Requirements 4.9, 5.7, 6.8, 7.1 to 7.4, 10.2, 10.5, 12.3
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import "./ui_setup.mjs";
import { SiteHarness } from "./site_harness.mjs";
import { AgentNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { CHIPS, chipPrompt } from "../js/chips.js";
import { reduceTrace } from "../js/trace-panel.js";

const NAME = "samudra_pangandaran_tours";
const BASE = SiteHarness.scope.base;
const config = JSON.parse(await readFile(new URL(`../${NAME}.network.json`, import.meta.url), "utf8"));
const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));

/** Plays all three agents. Each agent has its own list of steps; a step is a function of what it has seen. */
class ThreeAgentModel {
  constructor(script) {
    this.script = script;
    this.counts = {};
    this.calls = [];
  }

  static agentOf(request) {
    const system = request.messages[0].content;
    if (system.includes("You check tour itineraries")) return "safety";
    if (system.includes("You price tours")) return "pricing";
    return "itinerary";
  }

  static receipts(request) {
    return request.messages.filter((m) => m.role === "tool").map((m) => JSON.parse(m.content));
  }

  async chat(request) {
    const agent = ThreeAgentModel.agentOf(request);
    const index = (this.counts[agent] = (this.counts[agent] ?? -1) + 1);
    this.calls.push({ agent, system: request.messages[0].content, tools: request.tools });
    const step = this.script[agent][index];
    if (!step) throw new Error(`No ${agent} step ${index}`);
    const out = step({
      user: request.messages.findLast((m) => m.role === "user").content,
      receipts: ThreeAgentModel.receipts(request),
    });
    if (out.text !== undefined) return { content: out.text, toolCalls: [] };
    return { content: "", toolCalls: [{ id: `${agent}-${index}`, type: "function", function: { name: out.tool, arguments: JSON.stringify(out.arguments) } }] };
  }
}

const last = ({ receipts }) => receipts.at(-1);
const received = (ctx) => JSON.parse(ctx.user);

/** The script for one chip. `plan` holds the planner arguments the itinerary agent would send. */
function script({ plan, party, transport, budget, book = false, total = () => 0 }) {
  return {
    itinerary: [
      () => ({ tool: "website_get_spots", arguments: {} }),
      () => ({ tool: "website_plan_itinerary", arguments: { ...plan, party_size: party, ...(budget ? { budget_idr: budget } : {}) } }),
      (c) => ({
        tool: "safety_agent",
        arguments: { itinerary: last(c).result.itinerary.map(({ spot, activity, type, ...s }) => s), date: plan.date, party_size: party, tour_length: plan.tour_length },
      }),
      (c) => ({
        tool: "pricing_agent",
        arguments: { itinerary: JSON.parse(last(c).text).itinerary.map(({ spot, activity, type, ...s }) => s), party_size: party, transport, ...(budget ? { budget_idr: budget } : {}), ...(book ? { confirm_booking: true } : {}) },
      }),
      (c) => ({ text: last(c).text }),
    ],
    safety: [
      (c) => ({ tool: "website_get_conditions", arguments: { date: received(c).date } }),
      (c) => ({ tool: "website_apply_safety_check", arguments: { itinerary: received(c).itinerary, date: received(c).date } }),
      (c) => ({ text: JSON.stringify(last(c).result) }),
    ],
    pricing: [
      (c) => ({ tool: "website_estimate_price", arguments: { itinerary: received(c).itinerary, party_size: received(c).party_size, ...(received(c).transport ? { transport: received(c).transport } : {}), ...(received(c).budget_idr ? { budget_idr: received(c).budget_idr } : {}) } }),
      ...(book
        ? [
          (c) => ({ tool: "website_confirm_booking", arguments: { expected_total_idr: last(c).result.totalIdr } }),
          (c) => ({ text: JSON.stringify({ estimate: c.receipts[0].result, booking: last(c) }) }),
        ]
        : [(c) => ({ text: JSON.stringify({ estimate: last(c).result }) })]),
    ],
  };
}

async function runChip(prompt, scripted, confirm = SiteHarness.approve) {
  const { registry, state } = await SiteHarness.page();
  const network = new AgentNetwork(config, NAME);
  const trace = new TraceBus();
  const model = new ThreeAgentModel(scripted);
  const ctx = {
    network, manifest, actions: registry, baseOrigin: BASE, displayOrigin: new URL(BASE).host,
    trace, isTop: true, frontMan: network.findFrontMan(), history: [], llm: model, confirmWebsiteActions: confirm,
  };
  trace.start("run", { input: prompt });
  const result = await runAgent(ctx, ctx.frontMan, prompt, null, []);
  let entries = { entries: [] };
  for (const event of trace.events) entries = reduceTrace(entries, event);
  return { result, state, entries: entries.entries, model, trace };
}

const today = () => SiteHarness.dayFromToday(0);
const agentOrder = (entries) => entries.filter((e) => e.kind === "agent").map((e) => e.label);

test("each model call stays within the 16,000 character budget for prompt and tools", async () => {
  const day = SiteHarness.dayFromToday(1);
  const { model } = await runChip("x", script({ plan: { tour_length: "full-day", date: day }, party: 4, transport: "none" }));
  for (const call of model.calls) {
    const size = call.system.length + JSON.stringify(call.tools).length;
    assert.ok(size <= 16000, `${call.agent}: ${size}`);
  }
});

test("chip 1: Itinerary, Safety Check, Pricing in order; calm day has no swap; totals match the catalogue", async () => {
  const chip = CHIPS[0];
  const date = SiteHarness.dayFromToday(chip.relativeDay);
  const { state, entries, result, model } = await runChip(chipPrompt(chip, today()), script({ plan: { tour_length: "full-day", date }, party: 4, transport: "none" }));
  assert.deepEqual(agentOrder(entries), ["Itinerary", "Safety Check", "Pricing"]);
  assert.equal(entries.find((e) => e.label === "Safety Check").caller, "Itinerary");
  assert.equal(entries.find((e) => e.label === "Pricing").caller, "Itinerary");
  assert.ok(entries.every((e) => e.status === "done"), JSON.stringify(entries.filter((e) => e.status !== "done")));
  assert.equal(state.safetyStatus, "checked");
  assert.deepEqual(state.swaps, []);
  assert.equal(state.partySize, 4);
  assert.equal(state.tourLength, "full-day");
  // 1 boat, tickets for 4 at Cagar Alam, Citumang and Green Canyon, and one guide day, no transport.
  assert.equal(state.estimate.totalIdr, 350000 + 4 * (25000 + 30000 + 20000) + 300000);
  assert.equal(state.estimate.lines.reduce((s, l) => s + l.totalIdr, 0), state.estimate.totalIdr);
  assert.match(result.text ?? result, /totalIdr/);
  // The page state, not the model, carried the itinerary between agents.
  assert.equal(model.calls.filter((c) => c.agent === "safety").length, 3);
});

test("chip 2: the high-tide day swaps the water activities, and pricing follows the revised itinerary", async () => {
  const chip = CHIPS[1];
  const date = SiteHarness.dayFromToday(chip.relativeDay);
  const { state, entries } = await runChip(chipPrompt(chip, today()), script({ plan: { tour_length: "half-day", date, water: true }, party: 2, transport: "none" }));
  assert.deepEqual(agentOrder(entries), ["Itinerary", "Safety Check", "Pricing"]);
  assert.ok(state.swaps.length >= 1);
  assert.ok(state.swaps.every((s) => s.reasons.some((r) => r.metric === "tideLevelM" && r.value >= r.threshold)));
  const types = new Map((await SiteHarness.spots()).flatMap((s) => s.activities.map((a) => [a.id, a.type])));
  assert.ok(state.itinerary.every((s) => types.get(s.activityId) === "land"));
  assert.ok(!state.estimate.lines.some((l) => l.item === "Boat rental"), "a swapped riverboat is not charged");
  assert.equal(state.estimate.itineraryKey, JSON.stringify(state.itinerary.map((s) => [s.spotId, s.activityId, s.start, s.end, s.day])));
});

test("chip 3: under budget with no transport; over budget with a car reports the overage and a cheaper option", async () => {
  const chip = CHIPS[2];
  const date = SiteHarness.dayFromToday(chip.relativeDay);
  const plan = { tour_length: "half-day", date, sunset: true, nature: true, water: false };
  const cheap = await runChip(chipPrompt(chip, today()), script({ plan, party: 2, transport: "none", budget: 1000000 }));
  assert.deepEqual(agentOrder(cheap.entries), ["Itinerary", "Safety Check", "Pricing"]);
  assert.equal(cheap.state.itinerary.at(-1).spotId, "pantai-barat");
  assert.ok(cheap.state.itinerary.some((s) => s.spotId === "cagar-alam"));
  assert.ok(cheap.state.estimate.totalIdr <= 1000000);
  assert.equal(cheap.state.estimate.overBudgetIdr, 0);

  const pricey = await runChip(chipPrompt(chip, today()), script({ plan, party: 2, transport: "car", budget: 1000000 }));
  const e = pricey.state.estimate;
  assert.equal(e.overBudgetIdr, e.totalIdr - 1000000);
  assert.ok(e.overBudgetIdr > 0);
  assert.match(e.suggestion, /No transport/);
});

test("a confirmed booking creates one simulated reference; declining the dialog creates none", async () => {
  const date = SiteHarness.dayFromToday(2);
  const plan = { tour_length: "half-day", date, water: true };
  const approved = await runChip("book it", script({ plan, party: 2, transport: "none", book: true }));
  assert.match(approved.state.booking.ref, /^ABT-/);
  assert.equal(approved.state.booking.simulated, true);
  assert.equal(approved.state.booking.estimate.totalIdr, approved.state.estimate.totalIdr);
  const declined = await runChip("book it", script({ plan, party: 2, transport: "none", book: true }), SiteHarness.decline);
  assert.equal(declined.state.booking, null);
});
