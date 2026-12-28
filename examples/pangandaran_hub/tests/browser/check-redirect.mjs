// Task 11.7 in a real browser: a peer origin that redirects is refused with a readable message.
//   node tests/browser/check-redirect.mjs     (Node 22, Chromium, site on 8090)
import assert from "node:assert/strict";
import http from "node:http";
import { Browser } from "./drive.mjs";
const cors = { "Access-Control-Allow-Origin": "*" };
const hits = [];
const listen = (port, handler) => new Promise((r) => { const s = http.createServer(handler); s.listen(port, "127.0.0.1", () => r(s)); });
const target = await listen(8097, (req, res) => { hits.push(req.url); res.writeHead(200, cors); res.end("{}"); });
const peer = await listen(8096, (req, res) => {
  if (req.url === "/agent-manifest.json") { res.writeHead(302, { ...cors, location: "http://127.0.0.1:8097/agent-manifest.json" }); return res.end(); }
  res.writeHead(200, cors); res.end("ok");
});
const browser = await Browser.launch({ port: 9490 });
try {
  const page = await browser.open("http://127.0.0.1:8090/");
  await page.waitFor(`document.querySelector('#assistant-status').textContent.startsWith('Ready')`, { what: "ready" });
  await page.eval(`window.__r = null; (async () => {
    const { installRedirectRefusal } = await import("/js/request-guard.js");
    const guard = installRedirectRefusal({ origins: ["http://127.0.0.1:8096"] });
    const result = {};
    try { await fetch("http://127.0.0.1:8096/agent-manifest.json"); result.redirect = "followed"; } catch (e) { result.redirect = e.name + ": " + e.message; }
    try { result.plain = await (await fetch("http://127.0.0.1:8096/plain")).text(); } catch (e) { result.plain = "failed: " + e.message; }
    guard.uninstall();
    window.__r = result;
  })()`);
  await page.waitFor(`window.__r !== null`, { timeout: 20000, what: "the fetch results" });
  const out = await page.eval(`window.__r`);
  console.log(JSON.stringify(out));
  assert.match(out.redirect, /^RedirectRefusedError: Refused: 127\.0\.0\.1:8096 redirected this request/);
  assert.equal(out.plain, "ok");
  assert.deepEqual(hits, [], "the redirect target was never contacted");
  console.log("OK");
} finally { await browser.close(); target.close(); peer.close(); }
