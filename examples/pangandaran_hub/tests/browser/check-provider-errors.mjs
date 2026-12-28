// Task 15.4: what the visitor sees for no key, 401, 404 and an offline provider.
//   node tests/browser/check-provider-errors.mjs   (Node 22, Chromium, site on 8090)
// Uses LLM_BASE_URL from ~/.config/ardianova/llm.env only to produce a real 401 and 404 from a
// live gateway; the key is never sent in the no-key and offline cases and is never printed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { Browser, sleep } from "./drive.mjs";
const env = Object.fromEntries(readFileSync(`${homedir()}/.config/ardianova/llm.env`, "utf8").split("\n").filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
const SITE = "http://127.0.0.1:8090/";
const PROMPT = "Hello, can you help me plan a trip?";
const cases = [
  { name: "no key", setup: null, expect: /key|settings/i },
  { name: "401 wrong key", setup: { baseUrl: env.LLM_BASE_URL, model: env.LLM_MODEL, apiKey: "wrong-key-for-test" }, expect: /401|key|rejected|invalid/i },
  { name: "404 wrong path", setup: { baseUrl: env.LLM_BASE_URL.replace(/\/v1$/, "/v1-missing"), model: env.LLM_MODEL, apiKey: "test-key-not-real" }, expect: /404|not found|address|URL/i },
  { name: "provider offline", setup: { baseUrl: "http://localhost:3999/v1", model: "any", apiKey: "test-key-not-real" }, expect: /reach|offline|network|unavailable|connect/i, corsOrigin: false },
];
const results = [];
for (const [i, c] of cases.entries()) {
  const browser = await Browser.launch({ port: 9480 + i });
  const page = await browser.open(SITE);
  try {
    await page.waitFor(`document.querySelector('#assistant-status').textContent.startsWith('Ready')`, { what: "ready" });
    if (c.setup) {
      await page.eval(`localStorage.setItem("pangandaran_hub.provider", ${JSON.stringify(JSON.stringify(c.setup))})`);
      await page.eval(`location.reload()`);
      await sleep(1500);
      await page.waitFor(`document.querySelector('#assistant-status').textContent.startsWith('Ready') && !document.querySelector('#mode-live').disabled`, { what: "ready again" });
    }
    await page.click("#mode-live");
    await sleep(700);
    let shown;
    if (!c.setup) {
      shown = await page.eval(`(() => { const d = document.querySelector('dialog'); return d && d.open ? d.innerText.slice(0, 300) : null; })()`);
    } else {
      await page.eval(`(() => { const i = document.querySelector('#ns-input'); i.value = ${JSON.stringify(PROMPT)}; document.querySelector('#ns-send').click(); })()`);
      await page.waitFor(`!document.querySelector('#provider-notice').hidden || /⚠|error|failed/i.test(document.querySelector('#ns-msgs').innerText)`, { timeout: 60000, what: "an error message" }).catch(() => {});
      shown = await page.eval(`(document.querySelector('#provider-notice').hidden ? '' : document.querySelector('#provider-notice').innerText + ' || ') + document.querySelector('#ns-msgs').innerText.slice(-400)`);
    }
    results.push({ case: c.name, shown: shown?.replace(/\s+/g, " ").slice(0, 400) ?? null, matched: Boolean(shown && c.expect.test(shown)) });
  } finally { await browser.close(); }
}
for (const r of results) console.log(JSON.stringify(r));
assert.ok(results.every((r) => r.shown), "every case shows the visitor something");
assert.ok(results.every((r) => r.matched), "every message gives usable guidance");
console.log("OK");
