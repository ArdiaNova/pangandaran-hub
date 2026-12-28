// The store-owned confirmation window (Task 7.5): readable summary, name stays here, one write.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { StubDocument } from "./stub_document.mjs";
import { ReservationWindow } from "../bridge/reservation-window.js";
import { DataStore } from "../js/data-store.js";
import { setOrderService } from "../js/operations.js";
import { OrderService } from "../js/order-service.js";
import { MemoryStorage, OrderStore } from "../js/order-store.js";
import { SiteActions } from "../site-actions.js";
import { readFileSync as __readOrigins } from "node:fs";
const HUB_ORIGINS = (() => { const o = JSON.parse(__readOrigins(new URL("../../pangandaran_hub/origins.json", import.meta.url), "utf8")); return [o.dev.hub, o.prod.hub]; })();
const isHubOnly = (list) => Array.isArray(list) && list.length === 1 && HUB_ORIGINS.includes(list[0]);

DataStore.loader = async (name) => JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
ReservationWindow.LOST_REPLY_PAUSE_MS = 0;

const args = (over = {}) => ({
  request_id: "demo-window-1", idempotency_key: "opaque-window-key-1", bundle_id: "route-bundle",
  items: [{ product_id: "banana-chips", qty: 1, expected_unit_idr: 65000 }, { product_id: "coconut-cookies", qty: 2, expected_unit_idr: 55000 }],
  pickup_location_id: "pantai-barat-coop-counter", pickup_date: "2027-01-03", expected_total_idr: 175000, ...over,
});

function open(over, { lose = false } = {}) {
  globalThis.document = StubDocument.fromHtml("<html><body></body></html>");
  const store = new OrderStore(new MemoryStorage());
  setOrderService(new OrderService({ store }));
  const settled = ReservationWindow.start(args({ ...(lose ? { simulate_timeout_after_commit: true } : {}), ...over }), { callerOrigin: ReservationWindow.CALLERS[0] });
  return { store, settled };
}
// Wait for the window to render from asynchronously loaded data. A fixed sleep raced with the
// data load when all test files ran in parallel.
async function ready(timeoutMs = 5000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const main = document.body.children.find((c) => c.tag === "main");
    if (main?.children?.length >= 3) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("The reservation window did not render in time.");
}
const parts = () => {
  const main = document.body.children.find((c) => c.tag === "main");
  const [intro, summary, form] = main.children;
  const [, input, error, confirm, cancel] = form.children;
  return { main, intro, summary, form, input, error, confirm, cancel };
};
const mainEl = () => document.body.children.find((c) => c.tag === "main");
const text = (e) => [e.textContent, ...(e.children ?? []).map(text)].join(" ");

test("the window shows a readable order, the caller, the simulation notice and no raw JSON", async () => {
  const { settled } = open();
  await ready();
  const { intro, summary } = parts();
  assert.ok(text(intro).includes(new URL(ReservationWindow.CALLERS[0]).host), "names the calling hub");
  assert.match(text(intro), /fictional and simulated/);
  assert.match(text(intro), /No payment/);
  const t = text(summary);
  assert.match(t, /1 × Banana Chips Family Pack/);
  assert.match(t, /2 × Coconut Sugar Cookies/);
  assert.match(t, /Total: Rp 175\.000/);
  assert.match(t, /Pantai Barat Cooperative Counter/);
  assert.doesNotMatch(document.body.children.map(text).join(" "), /idempotency|request_id|\{/);
  parts().cancel.dispatch("click");
  await settled;
});

test("an empty pickup name is refused and nothing is written", async () => {
  const { store, settled } = open();
  await ready();
  const { form, error } = parts();
  form.dispatch("submit", { preventDefault() {} });
  assert.equal(error.hidden, false);
  assert.match(error.textContent, /pickup name/i);
  assert.equal(store.count(), 0);
  parts().cancel.dispatch("click");
  await settled;
});

test("confirming writes once; the caller gets a reference but never the pickup name", async () => {
  const { store, settled } = open();
  await ready();
  const { form, input } = parts();
  input.value = "Rina";
  form.dispatch("submit", { preventDefault() {} });
  form.dispatch("submit", { preventDefault() {} });
  const result = await settled;
  assert.equal(result.ok, true);
  assert.match(result.order.reference, /^DEMO-PK-/);
  assert.equal(store.count(), 1, "a second click does not write again");
  assert.doesNotMatch(JSON.stringify(result), /Rina/);
  assert.equal(store.read().orders[0].pickupName, "Rina", "the name stays on this site");
  assert.match(text(mainEl()), /Your reference is DEMO-PK-/);
});

test("cancelling reserves nothing and tells the caller why", async () => {
  const { store, settled } = open();
  await ready();
  parts().cancel.dispatch("click");
  const result = await settled;
  assert.equal(result.ok, false);
  assert.equal(result.cancelled, true);
  assert.equal(store.count(), 0);
});

test("a lost reply after the order is saved is shown, then reported as an unknown outcome", async () => {
  const { store, settled } = open({}, { lose: true });
  await ready();
  const { form, input } = parts();
  input.value = "Rina";
  form.dispatch("submit", { preventDefault() {} });
  await assert.rejects(settled, /outcome unknown/i);
  assert.equal(store.count(), 1, "the order was saved exactly once");
  assert.match(text(mainEl()), /will not send the order again/);
});

test("a stale price opens no window at all", async () => {
  globalThis.document = StubDocument.fromHtml("<html><body></body></html>");
  setOrderService(new OrderService({ store: new OrderStore(new MemoryStorage()) }));
  const result = await ReservationWindow.start(args({ expected_total_idr: 1 }), { callerOrigin: ReservationWindow.CALLERS[0] });
  assert.equal(result.ok, false);
  assert.match(result.reason, /current total/);
  assert.equal(document.body.children.some((c) => c.tag === "main"), false);
});

test("the shared definition is irreversible, confirms in its own window and allows only Pangandaran Hub", () => {
  const d = ReservationWindow.definition();
  const local = SiteActions.definitions().find((x) => x.name === "reserve_pickup");
  assert.equal(d.effect, "irreversible");
  assert.equal(d.availability, "bridge");
  assert.equal(d.confirmsInWindow, true);
  assert.ok(isHubOnly(d.callerOrigins), String(d.callerOrigins));
  assert.deepEqual(d.inputSchema, local.inputSchema);
  assert.match(d.description, /never ask for it/);
});
