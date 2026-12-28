// End-to-end Instant Demo in a real browser: node tests/browser/run-demo.mjs
// Starts nothing itself: serve the four sites first (see README).
import { readFileSync } from "node:fs";
import { Browser, sleep } from "./drive.mjs";
const ORIGINS = JSON.parse(readFileSync(new URL("../../origins.json", import.meta.url), "utf8"))[process.env.ORIGINS ?? "dev"];

const SITE = process.env.SITE ?? `${ORIGINS.hub}/`;
const OUT = process.env.OUT ?? "/tmp/ardianova";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browser = await Browser.launch();
const page = await browser.open(SITE);
let report = { ok: false };
try {
  await page.waitFor(`document.querySelector('#assistant-status').textContent.startsWith('Ready') && !document.querySelector('#demo-button').disabled`, { timeout: 30000, what: "the page to be ready" });
  log("page ready:", await page.eval(`document.querySelector('#assistant-status').textContent`));
  await page.click("#demo-button");
  log("clicked the demo button");

  const approved = new Set();
  const end = Date.now() + 120000;
  while (Date.now() < end) {
    const done = await page.eval(`/Complete simulated package|Partial package|Draft/.test(document.querySelector('#package')?.textContent ?? '')`);
    const card = await page.eval(`(() => { const c = [...document.querySelectorAll('.ns-consent')].find((x) => x.querySelector('button[data-d="allow"]')); return c ? c.innerText.slice(0, 300) : null; })()`);
    if (card) {
      const key = card.slice(0, 120);
      if (!approved.has(key)) { approved.add(key); log("consent card:", JSON.stringify(card.replace(/\s+/g, " ").slice(0, 200))); }
      await page.click('.ns-consent button[data-d="allow"]');
      await sleep(600);
      continue;
    }
    if (done) break;
    await sleep(500);
  }
  await page.waitFor(`/Complete simulated package|Partial package|Draft/.test(document.querySelector('#package')?.textContent ?? '')`, { timeout: 5000, what: "the package" });
  const pkg = await page.eval(`document.querySelector('#package').innerText`);
  const trace = await page.eval(`[...document.querySelectorAll('#trace-body li')].map((l) => l.textContent)`);
  const proof = await page.eval(`document.querySelector('#proof-data').innerText`);
  log("PACKAGE:\n" + pkg);
  log("PROOF:\n" + proof);
  log("TRACE (first 40):\n" + trace.slice(0, 40).join("\n"));
  report = { ok: true, consentCards: approved.size, package: pkg, proof, traceLines: trace.length };
  await page.screenshot(`${OUT}-demo.png`);

  if (process.env.RESERVE !== "0") {
    log("--- reservation phase ---");
    await page.waitFor(`!document.querySelector('#reserve-button').disabled`, { timeout: 10000, what: "the reserve button" });
    await page.click("#reserve-button");
    const popupSeen = new Set();
    const stop = Date.now() + 120000;
    while (Date.now() < stop) {
      const ledgerText = await page.eval(`document.querySelector('#ledger').innerText`);
      if (/reconciled|committed|declined/.test(ledgerText) && !(await page.eval(`!!document.querySelector('.ns-consent button[data-d]')`))) { log("ledger settled"); break; }
      const card = await page.eval(`(() => { const c = [...document.querySelectorAll('.ns-consent')].find((x) => x.querySelector('button[data-d="allow"]')); return c ? c.innerText.slice(0, 260) : null; })()`);
      if (card) { log("consent card:", JSON.stringify(card.replace(/\s+/g, " ").slice(0, 200))); await page.click('.ns-consent button[data-d="allow"]'); await sleep(700); continue; }
      const open = await page.eval(`(() => { const b = document.querySelector('.ns-consent button[data-d="open"]'); return b ? b.parentElement.parentElement.innerText.slice(0, 260) : null; })()`);
      if (open) { log("open-window prompt:", JSON.stringify(open.replace(/\s+/g, " "))); await page.click('.ns-consent button[data-d="open"]'); await sleep(1500); continue; }
      for (const t of await browser.pages()) {
        if (t.targetId === page.targetId || !t.url.startsWith(ORIGINS.gifts + "/") || popupSeen.has(t.targetId + t.url)) continue;
        popupSeen.add(t.targetId + t.url);
        const popup = await browser.attach(t.targetId);
        await sleep(1200);
        log("POPUP", t.url, "\n" + await popup.eval(`document.body.innerText.slice(0, 1500)`));
        log("POPUP buttons:", JSON.stringify(await popup.eval(`[...document.querySelectorAll('button')].map((b) => b.textContent.trim())`)));
        await popup.screenshot(`${OUT}-popup.png`).catch(() => {});
        await popup.eval(`(() => { const i = document.querySelector('#pickup-name'); if (i) { i.value = 'Rina'; i.dispatchEvent(new Event('input', {bubbles: true})); } })()`);
        const choose = await popup.eval(`(() => { const b = [...document.querySelectorAll('button')].find((x) => /confirm|approve|allow|yes|reserve/i.test(x.textContent) && !/not|don.t|decline|cancel/i.test(x.textContent)); if (!b) return null; b.setAttribute('data-pick','1'); return b.textContent.trim(); })()`);
        log("clicking in popup:", choose);
        if (choose) await popup.click('[data-pick="1"]');
      }
      await sleep(500);
    }
    log("LEDGER:\n" + await page.eval(`document.querySelector('#ledger').innerText`));
    log("CHAT (last 1200 chars):\n" + (await page.eval(`document.querySelector('#ns-msgs').innerText`)).slice(-1200));
    await page.screenshot(`${OUT}-reserved.png`);
  }
} catch (error) {
  log("FAILED:", error.message);
  log("page text:", (await page.eval(`document.body.innerText.slice(0, 1500)`).catch(() => "?")));
  await page.screenshot(`${OUT}-failure.png`).catch(() => {});
  report.error = error.message;
}
const origins = [...new Set(browser.requests.map((r) => new URL(r.url).origin))];
log("request origins:", origins.join(", "));
log("errors:", JSON.stringify(browser.errors.slice(0, 12), null, 1));
await browser.close();
process.exitCode = report.ok ? 0 : 1;
