// Validates: Requirement 12: the published Outcome Ledger vectors match the implementation.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { OrderService } from "../js/order-service.js";
import { MemoryStorage, OrderStore } from "../js/order-store.js";
import { OutcomeLedger, UnknownOutcomeError } from "../js/outcome-ledger.js";
const vectors = JSON.parse(readFileSync(new URL("../docs/outcome-ledger.vectors.json", import.meta.url), "utf8"));
const reach = (state) => {
  const l = new OutcomeLedger();
  l.propose({ requestId: "r", idempotencyKeyHash: "h", action: "reserve", origin: "x", amountIdr: 1 });
  for (const step of vectors.paths[state]) {
    if (step === "visitor_confirmed") l.confirmed("r");
    else if (step === "unknown") l.unknown("r", "lost");
    else if (step === "committed" || step === "reconciled") l[step]("r", { reference: "REF" });
    else l.declined("r");
  }
  return l;
};
const apply = (l, to) => (to === "visitor_confirmed" ? l.confirmed("r") : to === "unknown" ? l.unknown("r", "lost") : to === "declined" ? l.declined("r") : l[to]("r", { reference: "REF" }));
test("every pair of states behaves as the vectors say", () => {
  const legal = new Set(vectors.legalTransitions.map(([a, b]) => `${a}>${b}`));
  // "proposed" is only ever the start state; no operation moves an entry back to it.
  for (const from of vectors.states) for (const to of vectors.states.filter((x) => x !== "proposed")) {
    const l = reach(from);
    assert.equal(l.get("r").status, from);
    if (legal.has(`${from}>${to}`)) assert.equal(apply(l, to).status, to, `${from} -> ${to}`);
    else assert.throws(() => apply(l, to), /Illegal/, `${from} -> ${to}`);
  }
});
const request = (r, simulate) => ({ ...r, bundleId: "route-bundle", items: [{ productId: "banana-chips", qty: 1, expectedUnitIdr: 65000 }], pickupLocationId: "pantai-barat-coop-counter", pickupDate: "2027-01-03", expectedTotalIdr: 65000, simulateTimeoutAfterCommit: simulate });
for (const s of vectors.scenarios) {
  test(`scenario: ${s.name}`, async () => {
    const store = new OrderStore(new MemoryStorage()), service = new OrderService({ store });
    const { requestId, idempotencyKey, simulateTimeoutAfterCommit } = s.request;
    const e = s.expect;
    if (e.reserveThrows) await assert.rejects(service.reserve(request({ requestId, idempotencyKey }, simulateTimeoutAfterCommit)), UnknownOutcomeError);
    else {
      const first = await service.reserve(request({ requestId, idempotencyKey }, simulateTimeoutAfterCommit));
      if (e.created !== undefined) assert.equal(first.created, e.created);
      if (s.second) {
        const second = await service.reserve(request({ requestId: s.second.requestId, idempotencyKey }, false));
        assert.equal(second.created === e.secondCreated, true);
        assert.equal(second.order.reference === first.order.reference, e.sameReference);
      }
    }
    assert.equal(store.count(), e.orders);
    if (e.ledgerStatus) assert.equal(service.ledger.get(requestId).status, e.ledgerStatus);
    if (e.attemptCount) assert.equal(service.ledger.get(requestId).attemptCount, e.attemptCount);
    if (e.retryOfWriteRefused) await assert.rejects(service.reserve(request({ requestId, idempotencyKey }, false)));
    if (e.statusReadFound) assert.equal((await service.status(requestId)).found, true);
    assert.equal(store.count(), e.orders, "no extra write happened");
  });
}
