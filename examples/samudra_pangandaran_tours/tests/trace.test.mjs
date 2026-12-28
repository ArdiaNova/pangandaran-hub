// Feature: samudra-pangandaran-tours, Property 12: Trace order preserved; panel behaviour
// Validates: Requirements 10.1 to 10.9
import assert from "node:assert/strict";
import test from "node:test";
import fc from "fast-check";
import "./ui_setup.mjs";
import { TraceBus } from "../runtime/trace.js";
import { createTracePanel, describeEntry, redactKey, reduceTrace } from "../js/trace-panel.js";

const start = (id, kind, extra = {}) => ({ phase: "start", id, kind, ...extra });
const end = (id, extra = {}) => ({ phase: "end", id, status: "ok", durationMs: 12, ...extra });

test("Property 12: entries keep start order, parent links, and an end event changes only its own entry", () => {
  fc.assert(
    fc.property(
      fc.array(fc.record({ kind: fc.constantFrom("agent", "tool"), fail: fc.boolean() }), { minLength: 1, maxLength: 12 }),
      fc.nat(),
      (specs, pick) => {
        const events = specs.map((s, i) => start(`s${i}`, s.kind, {
          parent: i === 0 ? null : `s${i - 1}`, agent: "safety_agent", tool: "website_get_conditions",
        }));
        let state = { entries: [] };
        for (const e of events) state = reduceTrace(state, e);
        assert.deepEqual(state.entries.map((e) => e.id), events.map((e) => e.id));
        state.entries.forEach((entry, i) => assert.equal(entry.parentId, i === 0 ? null : `s${i - 1}`));
        const target = pick % specs.length;
        const after = reduceTrace(state, end(`s${target}`, specs[target].fail ? { status: "error", error: "boom" } : {}));
        after.entries.forEach((entry, i) => {
          if (i === target) {
            assert.equal(entry.status, specs[target].fail ? "failed" : "done");
            assert.equal(entry.error, specs[target].fail ? "boom" : null);
          } else assert.deepEqual(entry, state.entries[i]);
        });
        assert.deepEqual(after.entries.map((e) => e.id), state.entries.map((e) => e.id));
      },
    ),
    { numRuns: 200 },
  );
});

test("agents get distinct labels and name their caller; tools show without the website_ prefix", () => {
  let state = { entries: [] };
  for (const e of [
    start("a", "run"),
    start("b", "agent", { agent: "itinerary_agent" }),
    start("c", "tool", { parent: "b", tool: "website_get_spots" }),
    start("d", "tool", { parent: "b", tool: "safety_agent" }),
    start("e", "agent", { parent: "d", agent: "safety_agent" }),
    start("f", "tool", { parent: "e", tool: "website_apply_safety_check" }),
    start("g", "tool", { parent: "b", tool: "pricing_agent" }),
    start("h", "agent", { parent: "g", agent: "pricing_agent" }),
  ]) state = reduceTrace(state, e);
  const labels = state.entries.map((e) => e.label);
  assert.deepEqual(labels, ["Itinerary", "get_spots", "Hand-off to Safety Check", "Safety Check", "apply_safety_check", "Hand-off to Pricing", "Pricing"]);
  assert.equal(state.entries[0].caller, "Visitor");
  assert.equal(state.entries[3].caller, "Itinerary");
  assert.equal(state.entries[6].caller, "Itinerary");
  assert.match(describeEntry(state.entries[3]), /Safety Check · called by Itinerary · running/);
});

test("a finished tool shows status and duration; a failure shows its message; a failed model request is listed", () => {
  let state = { entries: [] };
  state = reduceTrace(state, start("b", "agent", { agent: "itinerary_agent" }));
  state = reduceTrace(state, start("c", "tool", { parent: "b", tool: "website_plan_itinerary" }));
  state = reduceTrace(state, end("c", { durationMs: 41.6 }));
  assert.match(describeEntry(state.entries[1]), /plan_itinerary · in Itinerary · done · 42 ms/);
  state = reduceTrace(state, { phase: "end", kind: "model_call", id: "m", parent: "b", status: "error", error: "provider said no", durationMs: 5 });
  assert.equal(state.entries.at(-1).status, "failed");
  assert.match(describeEntry(state.entries.at(-1)), /Model request .* failed .* error: provider said no/);
});

test("a new run clears the earlier entries", () => {
  let state = reduceTrace({ entries: [] }, start("b", "agent", { agent: "itinerary_agent" }));
  assert.equal(state.entries.length, 1);
  state = reduceTrace(state, start("r", "run"));
  assert.equal(state.entries.length, 0);
});

test("redactKey removes the key and anything shaped like one", () => {
  fc.assert(
    fc.property(fc.string({ minLength: 4, maxLength: 40 }), (key) => {
      assert.ok(!redactKey(`error: ${key} bad ${key}`, key).includes(key));
    }),
    { numRuns: 200 },
  );
  assert.equal(redactKey("Bearer abcdefghijklmnop1234", ""), "Bearer [key hidden]");
  assert.equal(redactKey("key gsk_abcdefgh12345678 x", ""), "key [key hidden] x");
});

test("the panel is a collapsible button with aria-expanded, listens to the bus, and hides the key", () => {
  const bus = new TraceBus();
  const root = document.createElement("div");
  const key = "gsk_SECRETSECRET123456";
  const panel = createTracePanel(bus, root, { getKey: () => key });
  assert.equal(panel.toggle.tag, "button");
  assert.equal(panel.toggle.getAttribute("aria-expanded"), "false");
  assert.equal(panel.body.hidden, true);
  panel.toggle.dispatch("click");
  assert.equal(panel.toggle.getAttribute("aria-expanded"), "true");
  assert.equal(panel.body.hidden, false);

  const run = bus.start("run", { input: "plan" });
  const agent = bus.start("agent", { agent: "itinerary_agent", parent: run });
  const tool = bus.start("tool", { tool: "website_get_spots", parent: agent });
  bus.fail(tool, new Error(`Authorization failed for ${key}`));
  assert.equal(panel.list.children.length, 2);
  const text = panel.list.children.map((li) => li.textContent).join("\n");
  assert.match(text, /Itinerary/);
  assert.ok(!text.includes(key));
  assert.match(text, /key hidden/);
  bus.start("run", { input: "again" });
  assert.equal(panel.list.children.length, 0);
});
