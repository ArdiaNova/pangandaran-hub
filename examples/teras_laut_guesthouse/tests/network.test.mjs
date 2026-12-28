import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import test from "node:test";
const SITE=fileURLToPath(new URL("..",import.meta.url));
const manifest=JSON.parse(await readFile(new URL("../agent-manifest.json",import.meta.url),"utf8"));
const network=JSON.parse(await readFile(new URL("../teras_laut_guesthouse.network.json",import.meta.url),"utf8"));

test("one focused stay advisor lists only the three read actions",()=>{
 const agents=network.tools.filter(t=>t.instructions); assert.deepEqual(agents.map(a=>a.name),["stay_advisor"]); assert.equal(manifest.networks[0].front_man,"stay_advisor");
 assert.deepEqual(agents[0].tools.sort(),["website_check_availability","website_get_rooms","website_quote_stay"]);
 assert.deepEqual(manifest.actions.agentTools,["get_rooms","check_availability","quote_stay"]);
});

test("network is grounded, synthetic and contains no room facts or prices",()=>{
 const text=network.tools.find(t=>t.name==="stay_advisor").instructions+network.commondefs.replacement_strings.rules;
 assert.match(text,/website_\* tool results/); assert.match(text,/fictional/); assert.match(text,/synthetic/); assert.match(text,/No payment/);
 assert.doesNotMatch(text,/Family Courtyard|425000|Rp\s?\d/);
});

test("generated files are current",()=>{
 const build=join(SITE,"..","..","skills","agentify-website","scripts","build_network.mjs");
 const run=spawnSync("node",[build,"teras_laut_guesthouse.hocon","--manifest","agent-manifest.json","--check"],{cwd:SITE,encoding:"utf8"});
 assert.equal(run.status,0,run.stdout+run.stderr);
});

test("manifest is closed, exports exact network and holds no secret",()=>{
 assert.deepEqual(manifest.allowed_peers,[]); assert.equal(manifest.peer_policy.mode,"closed"); assert.equal(manifest.linking.exports[0].network,"teras_laut_guesthouse");
 assert.doesNotMatch(JSON.stringify({manifest,network}),/gsk_[A-Za-z0-9]+|sk-[A-Za-z0-9]{16,}|apiKey\s*:\s*[^\s]/i);
});
