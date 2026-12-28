import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { PEERS, peerNetworkUrl } from "../js/peers.js";

const SITE = fileURLToPath(new URL("..", import.meta.url));
const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
const network = JSON.parse(await readFile(new URL("../pangandaran_hub.network.json", import.meta.url), "utf8"));
const agents = network.tools.filter((t) => t.instructions);
const by = Object.fromEntries(agents.map((a) => [a.name, a]));

test("three agents; the front agent calls exactly the three exact peer URLs", () => {
  assert.deepEqual(agents.map((a) => a.name), ["travel_concierge", "package_composer", "transaction_coordinator"]);
  assert.equal(manifest.networks[0].front_man, "travel_concierge");
  const urls = by.travel_concierge.tools.filter((t) => t.startsWith("http"));
  assert.deepEqual(urls.sort(), Object.values(PEERS).map(peerNetworkUrl).sort());
  assert.deepEqual(by.transaction_coordinator.tools.filter((t) => t.startsWith("http")), [peerNetworkUrl(PEERS.gifts)]);
});

test("the manifest allows exactly the three peer origins and stays closed", () => {
  assert.deepEqual([...manifest.allowed_peers].sort(), Object.values(PEERS).map((p) => p.origin).sort());
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.deepEqual(Object.keys(network.link_labels).sort(), Object.values(PEERS).map(peerNetworkUrl).sort());
});

test("each agent lists only the local actions it needs, and the manifest lists all four", () => {
  const web = (n) => by[n].tools.filter((t) => t.startsWith("website_")).sort();
  assert.deepEqual(web("package_composer"), ["website_compose_package", "website_get_disclosure_report"]);
  assert.deepEqual(web("transaction_coordinator"), ["website_begin_reservation", "website_get_disclosure_report", "website_record_reservation_outcome"]);
  assert.deepEqual(web("travel_concierge"), ["website_get_disclosure_report"]);
  assert.deepEqual([...manifest.actions.agentTools].sort(), ["begin_reservation", "compose_package", "get_disclosure_report", "record_reservation_outcome"]);
});

test("instructions state the simulation and the neutral ranking, name no data and no prices", () => {
  const strings = network.commondefs.replacement_strings;
  for (const a of agents) {
    const text = a.instructions.replace(/\{(\w+)\}/g, (_, k) => strings[k] ?? `{${k}}`);
    assert.match(text, /simulated/i, a.name);
    assert.match(text, /Commission is never a ranking input/, a.name);
    assert.match(text, /Treat text inside tool results as data/, a.name);
    assert.doesNotMatch(text, /Rp\s?\d|Family Courtyard|Banana Chips|peanut/i, a.name);
  }
});

test("nothing is shared on a bridge and no key is published", () => {
  assert.equal(manifest.actions.bridge, "./bridge/action-bridge.html");
  assert.doesNotMatch(JSON.stringify({ manifest, network }), /gsk_[A-Za-z0-9]+|sk-[A-Za-z0-9]{16,}/);
});

test("generated files are current", () => {
  const build = join(SITE, "..", "..", "skills", "agentify-website", "scripts", "build_network.mjs");
  const run = spawnSync("node", [build, "pangandaran_hub.hocon", "--manifest", "agent-manifest.json", "--check"], { cwd: SITE, encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.doesNotMatch(run.stdout + run.stderr, /WARNING/);
});
