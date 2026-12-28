import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { registerActions as bridgeRegister } from "../bridge/bridge-actions.js";
import { DataStore } from "../js/data-store.js";
import { OrderService } from "../js/order-service.js";
import { MemoryStorage, OrderStore } from "../js/order-store.js";
import { setOrderService } from "../js/operations.js";
import { registerActions,SiteActions } from "../site-actions.js";
import { readFileSync as __readOrigins } from "node:fs";
const HUB_ORIGINS = (() => { const o = JSON.parse(__readOrigins(new URL("../../pangandaran_hub/origins.json", import.meta.url), "utf8")); return [o.dev.hub, o.prod.hub]; })();
const isHubOnly = (list) => Array.isArray(list) && list.length === 1 && HUB_ORIGINS.includes(list[0]);
DataStore.loader=async(name)=>JSON.parse(await readFile(new URL(`../data/${name}.json`,import.meta.url),"utf8"));
const scope={base:"http://127.0.0.1:8093",network:"pesisir_karya_umkm"};
async function registry(register){const r=new ActionRegistry(),definitions=[];await register({register:d=>(definitions.push(d),r.register(scope,d))});return{r,definitions};}
async function result(r,name,args){const e=r.catalog(scope).find(x=>x.name===name);const receipts=await r.execute(r.prepare({kind:"action",action:e.ref,arguments:args}),async()=>true,`test-${name}`);assert.equal(receipts[0].status,"succeeded");return receipts[0].result;}
const request={date:"2027-01-03",itinerary:[{spotId:"cagar-alam",start:"13:30",end:"15:30",day:1},{spotId:"pantai-barat",start:"17:18",end:"18:18",day:1}],party_size:4,gift_budget_idr:300000,excluded_ingredients:["peanut"],listed_allergen_preferences:["peanut"],min_shelf_life_days:7,avoid_fragile:true};

test("page and bridge expose the same actions only to Pangandaran Hub",async()=>{const local=await registry(registerActions),bridge=await registry(bridgeRegister);const names=["get_products","recommend_bundle","quote_bundle","reserve_pickup","get_order_status"];assert.deepEqual(local.definitions.map(d=>d.name),names);assert.deepEqual(bridge.definitions.map(d=>d.name),names);for(const d of bridge.definitions){assert.equal(d.availability,"bridge",d.name);assert.ok(isHubOnly(d.callerOrigins),String(d.callerOrigins));assert.deepEqual(d.inputSchema,local.definitions.find(x=>x.name===d.name).inputSchema);}assert.equal(local.definitions.find(d=>d.name==="reserve_pickup").effect,"irreversible");for(const name of SiteActions.READS)assert.equal(local.definitions.find(d=>d.name===name).effect,"read");});

test("actions return synthetic source, route bundle and current quote",async()=>{const{r}=await registry(registerActions);const catalogue=await result(r,"get_products",{});assert.equal(catalogue.products.length,6);assert.equal(catalogue.source.provenance.dataStatus,"synthetic");const recommendation=await result(r,"recommend_bundle",request);assert.equal(recommendation.bundle.totalIdr,245000);assert.equal(recommendation.bundle.pickup.nearSpotId,"pantai-barat");const quote=await result(r,"quote_bundle",{items:recommendation.bundle.items.map(x=>({product_id:x.productId,qty:x.qty})),pickup_location_id:recommendation.bundle.pickup.pickupId});assert.equal(quote.totalIdr,245000);assert.equal(quote.lines.length,3);});

test("quote refuses unknown, excess-stock and wrong-pickup arguments",async()=>{const{r}=await registry(registerActions);assert.equal((await result(r,"quote_bundle",{items:[{product_id:"unknown",qty:1}],pickup_location_id:"pantai-barat-coop-counter"})).ok,false);assert.equal((await result(r,"quote_bundle",{items:[{product_id:"banana-chips",qty:2}],pickup_location_id:"pantai-barat-coop-counter"})).ok,false);assert.equal((await result(r,"quote_bundle",{items:[{product_id:"banana-chips",qty:1}],pickup_location_id:"unknown"})).ok,false);});

test("irreversible action reports timeout-after-commit as unknown, then status read reconciles it",async()=>{
 setOrderService(new OrderService({store:new OrderStore(new MemoryStorage())}));
 const{r}=await registry(registerActions);const entry=r.catalog(scope).find(x=>x.name==="reserve_pickup");
 const args={request_id:"demo-action-lost",idempotency_key:"opaque-action-key-123",bundle_id:"route-bundle",items:[{product_id:"banana-chips",qty:1,expected_unit_idr:65000}],pickup_location_id:"pantai-barat-coop-counter",pickup_date:"2027-01-03",expected_total_idr:65000,simulate_timeout_after_commit:true};
 const receipts=await r.execute(r.prepare({kind:"action",action:entry.ref,arguments:args}),async()=>true,"test-lost");
 assert.equal(receipts[0].status,"unknown");assert.match(receipts[0].error,/outcome unknown/i);
 const status=await result(r,"get_order_status",{request_id:"demo-action-lost"});assert.equal(status.status,"reconciled");assert.equal(status.found,true);
});

test("the order status read runs in this site's own window, shows a note, and returns the same result", async () => {
  const { statusInOwnWindow } = await import("../bridge/bridge-actions.js");
  const calls = [];
  const local = { name: "get_order_status", effect: "read", description: "Reconcile.", inputSchema: {}, execute: async (a) => (calls.push(a), { found: true }) };
  const appended = [];
  globalThis.document = { title: "", body: { append: (n) => appended.push(n.textContent) }, createElement: () => ({ textContent: "" }) };
  const d = statusInOwnWindow(local);
  assert.equal(d.availability, "bridge", "a partner network is offered only bridge actions");
  assert.equal(d.effect, "write", "the runtime opens this site's own window only for non-read actions");
  assert.equal(d.confirmsInWindow, true, "no generic approval dialog");
  assert.equal(local.effect, "read", "the site's own definition stays a read");
  assert.deepEqual(await d.execute({ request_id: "r" }, {}), { found: true });
  assert.deepEqual(calls, [{ request_id: "r" }]);
  assert.match(appended[0], /checking your simulated order/);
  delete globalThis.document;
});
