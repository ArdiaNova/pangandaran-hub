// The page script: catalogue, confirmation dialog, assistant-unavailable fallback.
// Validates: Requirements 1.4, 1.9, 2.5, 6.9, 6.10, 6.11, 6.14
import assert from "node:assert/strict";
import test from "node:test";
import { BASE } from "./ui_setup.mjs";
import { SiteHarness } from "./site_harness.mjs";
import { SiteActions } from "../site-actions.js";
import { TourState } from "../js/tour-state.js";
import { AssistantMount, CatalogueView } from "../site.js";
import { DataStore } from "../js/data-store.js";

test("spot cards show activities, durations, best time and hours; prices show Rp with approx. USD", async () => {
  await CatalogueView.render();
  const cards = document.querySelector("#spots").children;
  assert.equal(cards.length, 6);
  const texts = (el) => (el.children.length ? el.children.flatMap(texts) : [el.textContent]);
  const first = texts(cards[0]).join("\n");
  const photo = cards[0].children[0];
  assert.equal(photo.tag, "img");
  assert.equal(photo.src, "img/pantai-timur.jpg");
  assert.match(photo.alt, /Pantai Timur/);
  assert.match(first, /Pantai Timur/);
  assert.match(first, /Best at sunrise/);
  assert.match(first, /Open 05:00 to 18:00 WIB/);
  assert.match(first, /Sunrise viewing \(land, 60 min\)/);
  const credits = texts(document.querySelector("#credits")).join("\n");
  assert.match(credits, /Header photo: "Pantai Pangandaran\.jpg" by Hahnsaja, CC BY-SA 4\.0/);
  assert.equal(document.querySelector("#credits").children.length, 7);
  const text = JSON.stringify(document.querySelector("#prices").children[0].children[0].children.map((tr) => tr.children.map((c) => c.textContent)));
  assert.match(text, /Rp 350\.000 per boat of up to 6 \(approx\. \$22\)/);
  assert.match(text, /Free/);
});

async function readyToBook() {
  SiteActions.state = TourState.shared;
  TourState.shared.reset();
  const { registry } = await SiteHarness.page();
  SiteActions.state = TourState.shared;
  const date = SiteHarness.dayFromToday(2);
  await SiteHarness.result(registry, "plan_itinerary", { tour_length: "half-day", date, water: true, party_size: 2 });
  await SiteHarness.result(registry, "apply_safety_check", { itinerary: TourState.shared.itinerary, date });
  const price = await SiteHarness.result(registry, "estimate_price", { itinerary: TourState.shared.itinerary, party_size: 2 });
  return price.totalIdr;
}

const item = (total) => ({ action: "confirm_booking", origin: BASE, effect: "irreversible", arguments: { expected_total_idr: total }, description: "" });

async function answer(total, label) {
  const result = AssistantMount.review([item(total)]);
  const dialog = await new Promise((resolve) => {
    const poll = () => {
      const d = document.body.children.at(-1);
      d?.open ? resolve(d) : setTimeout(poll, 5);
    };
    poll();
  });
  assert.equal(dialog.children[0].textContent, AssistantMount.DIALOGS.confirm_booking.title);
  assert.equal(dialog.children[0].autofocus, true);
  assert.equal(dialog.children[0].tabIndex, -1);
  if (label === null) dialog.pressEscape();
  else dialog.querySelectorAll("button").find((b) => b.textContent === label).dispatch("click");
  return { dialog, accepted: await result };
}

test("the booking dialog shows the itinerary, safety swaps, total and the simulation notice; confirm resolves true", async () => {
  const total = await readyToBook();
  const content = await AssistantMount.dialogContent(item(total));
  const text = content.details.map(([k, v]) => `${k}: ${v}`).join("\n");
  assert.match(text, /Swapped/);
  assert.match(text, /Total: Rp /);
  assert.match(text, /No payment is taken/);
  assert.match(text, /Day 1, 08:00/);
  const { accepted } = await answer(total, "Confirm booking");
  assert.equal(accepted, true);
});

test("decline and Escape resolve false", async () => {
  const total = await readyToBook();
  assert.equal((await answer(total, "Don't book")).accepted, false);
  assert.equal((await answer(total, null)).accepted, false);
});

test("a booking the site would refuse opens no dialog and gives the reason", async () => {
  TourState.shared.reset();
  const before = document.body.children.length;
  await assert.rejects(AssistantMount.review([item(1000)]), /no itinerary|safety-checked/);
  assert.equal(document.body.children.length, before);
});

test("a booking bundled with other actions runs nothing", async () => {
  await assert.rejects(AssistantMount.review([item(1), { ...item(1), action: "get_spots" }]), /own confirmation/);
});

test("when the runtime fails to load, the catalogue shows and the status says the assistant is unavailable", async () => {
  const realStart = DataStore.loader;
  AssistantMount.store = null;
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  const status = document.querySelector("#assistant-status");
  // Node has no ./runtime/index.js browser environment (no `location`), so boot fails here.
  const engine = await AssistantMount.start();
  assert.equal(engine, null);
  assert.match(status.textContent, /assistant is unavailable/);
  assert.equal(document.querySelector("#spots").children.length, 6);
  assert.ok(document.body.children.some((el) => el.id === "settings-dialog"), "Settings stays reachable");
  DataStore.loader = realStart;
  delete globalThis.localStorage;
});
