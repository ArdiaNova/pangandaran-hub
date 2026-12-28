// The Transaction tab must not claim an order was found before a status read found it.
import assert from "node:assert/strict";
import test from "node:test";
import { StubDocument } from "../../pesisir_karya_umkm/tests/stub_document.mjs";
import { renderLedger } from "../js/package-view.js";
const text = (e) => [e.textContent, ...(e.children ?? []).map(text)].join(" ");
function render(status, history) {
  globalThis.document = StubDocument.fromHtml("<html><body></body></html>");
  const root = document.createElement("div");
  const entry = { requestId: "r1", status, attemptCount: 1, bookingRef: status === "reconciled" ? "DEMO-PK-00001" : null };
  renderLedger(root, { entries: new Map([["r1", entry]]) }, new Map([["r1", history]]));
  return text(root);
}
test("unknown and unresolved says so, and never claims the order was found", () => {
  const t = render("unknown", ["proposed", "unknown"]);
  assert.match(t, /outcome is unknown/);
  assert.doesNotMatch(t, /found the existing order/);
});
test("reconciled says the status read found the order", () => {
  assert.match(render("reconciled", ["proposed", "unknown", "reconciled"]), /a status read found the existing order/);
});
test("the record manager is shown in words, not as a data id", async () => {
  const { managerLabel } = await import("../js/package-view.js");
  assert.equal(managerLabel("pangandaran_hub"), "Pangandaran Hub");
  assert.equal(managerLabel("business"), "the business itself");
});
