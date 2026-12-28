// Validates: Requirements 9, 11 (Pangandaran Hub Open Local Commerce): origins outside the closed
// peer policy are refused by the real runtime gate, with a message the visitor can read.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Engine, manifestAllowsPeer } from "../runtime/engine.js";
import { PEERS } from "../js/peers.js";
const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
test("the three declared peer origins pass the closed policy", () => {
  for (const peer of Object.values(PEERS)) assert.equal(manifestAllowsPeer(`${peer.origin}/${peer.network}`, manifest), true, peer.name);
});
test("any other origin is denied, including look-alikes of an allowed origin", () => {
  const stay = PEERS.stay.origin;
  const denied = [
    "https://evil.example/network",
    "http://127.0.0.1:8099/network",              // other port on the same host
    "https://127.0.0.1:8091/network",             // other scheme, same host and port
    "http://localhost:8091/network",              // other host name for the same machine
    "http://127.0.0.1:8091.evil.example/network", // allowed origin as a prefix
    "http://127.0.0.1:8091@evil.example/network", // allowed origin as user-info
    `${stay.replace("http://", "http://user:pw@")}.evil.example/network`,
    "javascript:alert(1)",
    "",
  ];
  for (const target of denied) assert.equal(manifestAllowsPeer(target, manifest), false, target || "(empty)");
});
test("a runtime allowance cannot widen the policy beyond what the visitor approved", () => {
  assert.equal(manifestAllowsPeer("https://evil.example/n", manifest, new Set()), false);
});
test("the engine refuses a denied origin with a visible Policy error and contacts nothing", async () => {
  const calls = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (url) => { calls.push(String(url)); throw new Error("no network in this test"); };
  try {
    const engine = new Engine({ originUrl: "http://127.0.0.1:8090" });
    assert.throws(() => engine._assertAllowedPeer("https://evil.example/network", manifest), /Policy: evil\.example is not in .*allowed_peers; refusing to contact it/);
    assert.doesNotThrow(() => engine._assertAllowedPeer(`${PEERS.gifts.origin}/${PEERS.gifts.network}`, manifest));
    assert.deepEqual(calls, []);
  } finally { globalThis.fetch = real; }
});
