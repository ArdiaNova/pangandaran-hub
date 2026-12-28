import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { registerActions as bridgeRegister } from "../bridge/bridge-actions.js";
import { addDays, localDateText } from "../js/date.js";
import { DataStore } from "../js/data-store.js";
import { registerActions, SiteActions } from "../site-actions.js";
import { readFileSync as __readOrigins } from "node:fs";
const HUB_ORIGINS = (() => { const o = JSON.parse(__readOrigins(new URL("../../pangandaran_hub/origins.json", import.meta.url), "utf8")); return [o.dev.hub, o.prod.hub]; })();
const isHubOnly = (list) => Array.isArray(list) && list.length === 1 && HUB_ORIGINS.includes(list[0]);
DataStore.loader=async(name)=>JSON.parse(await readFile(new URL(`../data/${name}.json`,import.meta.url),"utf8"));
const scope={base:"http://127.0.0.1:8091",network:"teras_laut_guesthouse"};
async function registry(register, definitions=[]){const r=new ActionRegistry(); await register({register:(d)=>(definitions.push(d),r.register(scope,d))}); return {r,definitions};}
async function result(r,name,args){const entry=r.catalog(scope).find((e)=>e.name===name); const plan=r.prepare({kind:"action",action:entry.ref,arguments:args}); const receipts=await r.execute(plan,async()=>true,`test-${name}`); assert.equal(receipts[0].status,"succeeded"); return receipts[0].result;}

test("page and bridge register the same three read schemas",async()=>{
 const local=await registry(registerActions), bridge=await registry(bridgeRegister);
 assert.deepEqual(local.definitions.map(d=>d.name),["get_rooms","check_availability","quote_stay"]);
 assert.deepEqual(bridge.definitions.map(d=>d.name),local.definitions.map(d=>d.name));
 for(const d of local.definitions) assert.equal(d.effect,"read");
 for(const d of bridge.definitions){assert.equal(d.effect,"read"); assert.equal(d.availability,"bridge"); assert.ok(isHubOnly(d.callerOrigins),String(d.callerOrigins)); assert.deepEqual(d.inputSchema,local.definitions.find(x=>x.name===d.name).inputSchema);}
 assert.deepEqual(SiteActions.SHARED_ON_BRIDGE,local.definitions.map(d=>d.name));
});

test("reads expose synthetic provenance and fixed demo quote",async()=>{
 const {r}=await registry(registerActions); const today=localDateText();
 const rooms=await result(r,"get_rooms",{}); assert.equal(rooms.rooms.length,3); assert.equal(rooms.source.provenance.dataStatus,"synthetic");
 const args={check_in:addDays(today,2),check_out:addDays(today,4),party_size:4,accessibility_needs:[],accommodation_budget_idr:900000};
 const availabilityArgs={check_in:args.check_in,check_out:args.check_out,party_size:args.party_size,accessibility_needs:args.accessibility_needs};
 const availability=await result(r,"check_availability",availabilityArgs); assert.ok(availability.options.some(o=>o.available));
 const quote=await result(r,"quote_stay",args); assert.equal(quote.recommended.roomId,"family-courtyard"); assert.equal(quote.recommended.totalIdr,850000); assert.equal(quote.source.businessId,"teras-laut");
});

test("bridge quote is stateless and carries no booking capability",async()=>{
 const {r,definitions}=await registry(bridgeRegister); const today=localDateText();
 const quote=await result(r,"quote_stay",{check_in:addDays(today,2),check_out:addDays(today,4),party_size:4,accommodation_budget_idr:900000});
 assert.equal(quote.recommended.totalIdr,850000);
 assert.ok(!definitions.some(d=>/book|reserve|confirm/.test(d.name)));
});
