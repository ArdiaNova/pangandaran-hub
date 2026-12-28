import assert from "node:assert/strict";
import test from "node:test";
import { OrderService } from "../js/order-service.js";
import { MemoryStorage, OrderStore } from "../js/order-store.js";
import { OutcomeLedger, UnknownOutcomeError } from "../js/outcome-ledger.js";
const request=(id="demo-request-1",key="opaque-key-123456",timeout=false)=>({requestId:id,idempotencyKey:key,bundleId:"route-bundle",items:[{productId:"banana-chips",qty:1,expectedUnitIdr:65000}],pickupLocationId:"pantai-barat-coop-counter",pickupDate:"2027-01-03",expectedTotalIdr:65000,simulateTimeoutAfterCommit:timeout});

test("ledger allows only legal transitions",()=>{const l=new OutcomeLedger();l.propose({requestId:"r",idempotencyKeyHash:"h",action:"reserve",origin:"x",amountIdr:1});assert.throws(()=>l.committed("r",{}),/Illegal/);l.confirmed("r");l.unknown("r","lost");l.reconciled("r",{reference:"X"});assert.equal(l.get("r").status,"reconciled");assert.throws(()=>l.declined("r"),/Illegal/);});

test("normal commit records one order and committed receipt",async()=>{const store=new OrderStore(new MemoryStorage()),service=new OrderService({store});const result=await service.reserve(request());assert.equal(result.ok,true);assert.equal(result.created,true);assert.match(result.order.reference,/^DEMO-PK-/);assert.equal(store.count(),1);assert.equal(service.ledger.get("demo-request-1").status,"committed");assert.match(result.receipt.idempotencyKeyHash,/^sha256:[a-f0-9]{64}$/);});

test("timeout after commit reports unknown, blocks write retry and reconciles by read",async()=>{const store=new OrderStore(new MemoryStorage()),service=new OrderService({store});await assert.rejects(service.reserve(request("demo-lost-1","opaque-key-lost-123",true)),UnknownOutcomeError);assert.equal(store.count(),1);assert.equal(service.ledger.get("demo-lost-1").status,"unknown");await assert.rejects(service.reserve(request("demo-lost-1","opaque-key-lost-123",false)),/Do not retry/);assert.equal(store.count(),1);const status=await service.status("demo-lost-1");assert.equal(status.found,true);assert.equal(status.status,"reconciled");assert.match(status.order.reference,/^DEMO-PK-/);assert.equal(store.count(),1);});

test("same idempotency key under a new request returns existing order",async()=>{const store=new OrderStore(new MemoryStorage()),service=new OrderService({store});const first=await service.reserve(request("demo-one-1","same-key-123456"));const second=await service.reserve(request("demo-two-2","same-key-123456"));assert.equal(first.order.reference,second.order.reference);assert.equal(second.created,false);assert.equal(store.count(),1);});

test("a fresh service sharing the same order store still finds the order by request id (popup closed, hidden frame reads)", async () => {
  const storage = new MemoryStorage();
  const popup = new OrderService({ store: new OrderStore(storage) });
  await assert.rejects(popup.reserve(request("demo-popup-1", "opaque-popup-key-1", true)), UnknownOutcomeError);
  const frame = new OrderService({ store: new OrderStore(storage) });
  const status = await frame.status("demo-popup-1");
  assert.equal(status.found, true);
  assert.equal(status.status, "committed", "the frame has no ledger entry; the caller owns unknown to reconciled");
  assert.match(status.order.reference, /^DEMO-PK-/);
  assert.equal(new OrderStore(storage).count(), 1);
  assert.equal((await frame.status("demo-never-made-1")).found, false);
});
