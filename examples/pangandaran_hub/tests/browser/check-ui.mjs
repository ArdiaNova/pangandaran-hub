// Asserting browser checks for tasks 13.8 and 14.1 to 14.3 and 14.5-style failure paths:
//   node tests/browser/check-ui.mjs        (Node 22, Chrome/Chromium, four sites on 8090-8093)
// Exits 1 on the first failed assertion. Not part of `npm test`.
import assert from "node:assert/strict";
import { Browser, sleep } from "./drive.mjs";
const SITE = process.env.SITE ?? "http://127.0.0.1:8090/";
const FOUR = ["http://127.0.0.1:8090", "http://127.0.0.1:8091", "http://127.0.0.1:8092", "http://127.0.0.1:8093"];
const log = (...a) => console.log(...a);
const PACKAGE_DONE = `/Complete simulated package|Partial package|Draft/.test(document.querySelector('#package')?.textContent ?? '')`;
const CARD = `(() => { const c = [...document.querySelectorAll('.ns-consent')].find((x) => x.querySelector('button[data-d="allow"]')); return c ? c.innerText : null; })()`;
const host = (card) => (card.match(/127\.0\.0\.1:(\d+)/) ?? [])[1];

async function runDemo({ decline = [] } = {}) {
  const browser = await Browser.launch({ port: 9450 + decline.length });
  const page = await browser.open(SITE);
  try {
    await page.waitFor(`document.querySelector('#assistant-status').textContent.startsWith('Ready') && !document.querySelector('#demo-button').disabled`, { what: "ready" });
    const ui = {};
    ui.summary = await page.eval(`document.querySelector('#request-summary').innerText`);
    ui.tabs = await page.eval(`(() => { document.querySelector('#tab-flow').focus(); const k = (key) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true})); k('ArrowRight'); const a = document.activeElement.id; k('End'); const e = document.activeElement.id; k('ArrowRight'); return [a, e, document.activeElement.id, [...document.querySelectorAll('[role=tabpanel]')].filter((p) => !p.hidden).length]; })()`);
    await page.click("#mode-demo");
    const cards = [];
    const end = Date.now() + 120000;
    while (Date.now() < end && !(await page.eval(PACKAGE_DONE))) {
      const card = await page.eval(CARD);
      if (!card) { await sleep(400); continue; }
      const port = host(card);
      cards.push(port);
      await page.click(decline.includes(port) ? '.ns-consent button[data-d="decline"]' : '.ns-consent button[data-d="allow"]');
      await sleep(700);
    }
    await page.waitFor(PACKAGE_DONE, { timeout: 5000, what: "a package" });
    await sleep(500);
    const result = {
      ui, cards,
      pressed: await page.eval(`[...document.querySelectorAll('.mode-control button')].map((b) => b.getAttribute('aria-pressed'))`),
      pkg: await page.eval(`document.querySelector('#package').innerText`),
      origins: [...new Set(browser.requests.filter((r) => r.where === "page" || true).map((r) => new URL(r.url).origin).filter((o) => o.startsWith("http")))],
      errors: browser.errors.filter((e) => !/declined|favicon/i.test(e.text)),
    };
    await page.eval(`document.querySelector('#tab-money').click()`);
    result.money = await page.eval(`document.querySelector('#proof-money').innerText`);
    await browser.client.send("Emulation.setDeviceMetricsOverride", { width: 360, height: 800, deviceScaleFactor: 1, mobile: true }, page.sessionId);
    await sleep(400);
    result.overflow = await page.eval(`[...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > 360.5 && !e.closest('pre,#trace-body')).length`);
    result.scrollWidth = await page.eval(`document.documentElement.scrollWidth`);
    return result;
  } finally { await browser.close(); }
}

log("14.1/14.2/14.3: approve every peer");
const full = await runDemo();
assert.deepEqual(full.cards.slice(0, 3).sort(), ["8091", "8092", "8093"], "one separate consent card per peer");
assert.match(full.pkg, /Complete simulated package/);
assert.deepEqual(full.origins.filter((o) => !FOUR.includes(o)), [], "only the four site origins are contacted");
assert.deepEqual(full.errors, [], "no page errors");
assert.deepEqual(full.pressed, ["true", "false"], "Instant Demo mode is shown as active");
assert.deepEqual(full.ui.tabs, ["tab-data", "tab-transaction", "tab-flow", 1], "tab keyboard navigation wraps and keeps one panel open");
assert.match(full.ui.summary, /4 people[\s\S]*peanut[\s\S]*Rp 2\.000\.000/);
assert.match(full.money, /Traveler total\s+Rp 1\.520\.000/);
assert.match(full.money, /Pangandaran Hub earns in total\s+Rp 102\.850/);
assert.match(full.money, /Commission used in ranking: no/);
assert.equal(full.overflow, 0, "nothing extends past a 360 px screen");
assert.equal(full.scrollWidth, 360);

log("14.3: decline Pesisir Karya independently");
const partial = await runDemo({ decline: ["8093"] });
assert.match(partial.pkg, /Partial package/);
assert.match(partial.pkg, /Where to stay/);
assert.match(partial.pkg, /Safe tour/);
assert.doesNotMatch(partial.pkg, /Local gifts/, "no gifts are invented for a declined peer");
assert.match(partial.pkg, /Pesisir Karya[\s\S]*declined/i);
assert.deepEqual(partial.errors, []);
log("OK");
