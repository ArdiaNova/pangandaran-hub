// Quick Try chips. Validates: Requirements 12.1 to 12.7
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import "./ui_setup.mjs";
import { CHIPS, ChipController, chipDate, chipPrompt, renderChips } from "../js/chips.js";
import { planItinerary } from "../js/planner.js";
import { conditionsResult } from "../js/read-models.js";
import { applySafetyCheck } from "../js/safety.js";

const read = async (n) => JSON.parse(await readFile(new URL(`../data/${n}.json`, import.meta.url), "utf8"));
const { spots } = await read("spots");
const conditions = await read("conditions");
const manifest = await read("../agent-manifest");
const TODAY = "2027-03-10";

test("three chips with the required labels, the same as the manifest's sample queries", () => {
  assert.deepEqual(CHIPS.map((c) => c.label), [
    "Full-day family tour for 4 tomorrow morning",
    "Half-day surf & river trip with high-tide safety check",
    "Relaxed sunset + nature walk under Rp 1,000,000",
  ]);
  assert.deepEqual(CHIPS.map((c) => c.label), manifest.networks[0].sample_queries);
  const container = document.createElement("div");
  renderChips(container, new ChipController({ hasKey: () => true, submit() {}, openSettings() {} }));
  assert.deepEqual(container.children.map((b) => b.textContent), CHIPS.map((c) => c.label));
});

test("each chip's date has a conditions reading, and the second chip's date is a high-tide day with a swap", () => {
  for (const chip of CHIPS) {
    const result = conditionsResult(conditions, chipDate(chip, TODAY), 1, TODAY);
    assert.equal(result.covered, true, chip.label);
    assert.match(chipPrompt(chip, TODAY), new RegExp(chipDate(chip, TODAY)));
  }
  const second = CHIPS[1];
  const date = chipDate(second, TODAY);
  const high = conditionsResult(conditions, date, 1, TODAY).readings.filter((r) => r.tideLevelM >= conditions.rules.highTideLevelM);
  assert.ok(high.length > 0);
  const plan = planItinerary({ spots, tourLength: "half-day", date, wants: { water: true } });
  const checked = applySafetyCheck({ itinerary: plan.itinerary, date, conditions, spots, today: TODAY });
  assert.equal(checked.status, "checked");
  assert.ok(checked.swaps.length >= 1, "the high-tide chip demonstrates a swap");
  assert.ok(checked.swaps.every((s) => s.reasons.some((r) => r.metric === "tideLevelM")));
});

test("with a key a click submits; without one it opens Settings, keeps the prompt and sends it after the key is saved", () => {
  const sent = [];
  let opened = 0;
  let key = false;
  const controller = new ChipController({ hasKey: () => key, submit: (p) => sent.push(p), openSettings: () => (opened += 1), today: () => TODAY });
  assert.equal(controller.click(CHIPS[2]), "needs-key");
  assert.equal(opened, 1);
  assert.deepEqual(sent, []);
  key = true;
  assert.equal(controller.keySaved(), true);
  assert.deepEqual(sent, [chipPrompt(CHIPS[2], TODAY)]);
  assert.equal(controller.keySaved(), false);
  assert.equal(controller.click(CHIPS[0]), "submitted");
  assert.equal(sent.length, 2);
});

test("chips are disabled while a run is in progress", () => {
  const sent = [];
  const controller = new ChipController({ hasKey: () => true, submit: (p) => sent.push(p), openSettings() {} });
  const container = document.createElement("div");
  const setDisabled = renderChips(container, controller);
  setDisabled(true);
  assert.ok(container.children.every((b) => b.disabled));
  assert.equal(controller.click(CHIPS[0]), "busy");
  assert.deepEqual(sent, []);
  setDisabled(false);
  assert.ok(container.children.every((b) => !b.disabled));
  assert.equal(controller.click(CHIPS[0]), "submitted");
});
