// Validates: Requirements 9, 11 (Pangandaran Hub Open Local Commerce): a redirect from a peer origin is
// refused with a readable message, and the redirect target is never contacted.
import assert from "node:assert/strict";
import http from "node:http";
import test from "node:test";
import { installRedirectRefusal, RedirectRefusedError } from "../js/request-guard.js";
const listen = (handler) => new Promise((resolve) => { const s = http.createServer(handler); s.listen(0, "127.0.0.1", () => resolve(s)); });
const originOf = (s) => `http://127.0.0.1:${s.address().port}`;
test("a peer that redirects to another origin is refused and the target sees nothing", async () => {
  const hits = [];
  const elsewhere = await listen((req, res) => { hits.push(req.url); res.writeHead(200, { "content-type": "application/json" }); res.end("{}"); });
  const peer = await listen((req, res) => {
    if (req.url === "/agent-manifest.json") { res.writeHead(302, { location: `${originOf(elsewhere)}/agent-manifest.json` }); return res.end(); }
    res.writeHead(200); res.end("ok");
  });
  const target = { fetch: globalThis.fetch, location: { href: "http://127.0.0.1:8090/" } };
  const guard = installRedirectRefusal({ origins: [originOf(peer)], target });
  try {
    await assert.rejects(target.fetch(`${originOf(peer)}/agent-manifest.json`), (e) => e instanceof RedirectRefusedError && /redirected this request/.test(e.message) && /exact published address/.test(e.message));
    assert.deepEqual(hits, [], "the redirect target was never contacted");
    assert.equal(await (await target.fetch(`${originOf(peer)}/plain`)).text(), "ok", "ordinary requests still work");
    assert.equal((await target.fetch(`${originOf(elsewhere)}/other`)).status, 200, "origins that are not peers are left alone");
  } finally { guard.uninstall(); peer.close(); elsewhere.close(); }
});
test("an unreachable peer keeps its own error and is not reported as a redirect", async () => {
  const dead = await listen(() => {}); const origin = originOf(dead); await new Promise((r) => dead.close(r));
  const target = { fetch: globalThis.fetch, location: { href: "http://127.0.0.1:8090/" } };
  const guard = installRedirectRefusal({ origins: [origin], target });
  try { await assert.rejects(target.fetch(`${origin}/agent-manifest.json`), (e) => !(e instanceof RedirectRefusedError)); } finally { guard.uninstall(); }
});
