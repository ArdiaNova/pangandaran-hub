// Captures the submission screenshots from the live sites (or local with ORIGINS=dev):
//   node tests/browser/capture-screenshots.mjs [out-folder]
// Desktop is 1280 px wide, mobile 390 px. Element shots are clipped to the element.
import { mkdirSync, readFileSync } from "node:fs";
import { Browser, sleep } from "./drive.mjs";
const ORIGINS = JSON.parse(readFileSync(new URL("../../origins.json", import.meta.url), "utf8"))[process.env.ORIGINS ?? "prod"];
const OUT = process.argv[2] ?? new URL("../../../../submission/screenshots/", import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(...a);
const DONE = `/Complete simulated package|Partial package|Draft/.test(document.querySelector('#package')?.textContent ?? '')`;
const browser = await Browser.launch({ port: 9520 });
const send = (page, method, params) => browser.client.send(method, params, page.sessionId);
async function viewport(page, width, height, mobile = false) {
  await send(page, "Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  // Smooth scrolling moves elements after the driver has measured them, so clicks miss.
  await page.eval(`document.documentElement.style.scrollBehavior = "auto"`).catch(() => {});
  await sleep(400);
}
async function shot(page, name, selector = null, pad = 12) {
  const { writeFileSync } = await import("node:fs");
  let clip;
  if (selector) {
    const r = await page.eval(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({ block: "start" }); const b = e.getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, width: b.width, height: b.height }; })()`);
    if (!r) throw new Error(`No element ${selector} for ${name}`);
    await sleep(300);
    clip = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: r.width + 2 * pad, height: Math.min(r.height + 2 * pad, 2400), scale: 1 };
  }
  const { data } = await send(page, "Page.captureScreenshot", { format: "png", ...(clip ? { clip, captureBeyondViewport: true } : {}) });
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(data, "base64"));
  log("saved", name);
}
async function allowCards(page, untilExpr, onCard = async () => {}) {
  const end = Date.now() + 120000;
  while (Date.now() < end && !(await page.eval(untilExpr))) {
    const has = await page.eval(`!!document.querySelector('.ns-consent button[data-d="allow"]')`);
    if (has) { await onCard(); await page.click('.ns-consent button[data-d="allow"]'); await sleep(700); continue; }
    const open = await page.eval(`!!document.querySelector('.ns-consent button[data-d="open"]')`);
    if (open) { await page.click('.ns-consent button[data-d="open"]'); await sleep(1500); continue; }
    await sleep(400);
  }
}
try {
  const page = await browser.open(`${ORIGINS.hub}/`);
  await viewport(page, 1280, 800);
  await page.waitFor(`document.querySelector('#assistant-status').textContent.startsWith('Ready') && !document.querySelector('#demo-button').disabled`, { what: "ready" });
  await page.eval(`document.documentElement.style.scrollBehavior = "auto"`);
  await page.eval(`scrollTo(0, 0)`); await sleep(300);
  await shot(page, "01-desktop-hero");
  await page.click("#demo-button");
  let consentSaved = false;
  await allowCards(page, DONE, async () => {
    if (consentSaved) return;
    consentSaved = true;
    await page.eval(`document.querySelector('.ns-consent').setAttribute('data-shot', '1')`);
    await shot(page, "02-consent-card", '[data-shot="1"]');
  });
  await sleep(800);
  await shot(page, "03-package", "#package");
  await page.eval(`document.querySelectorAll('.pkg-card')[1].setAttribute('data-shot', 'tour')`);
  await shot(page, "04-tour-high-tide-swap-and-score", '[data-shot="tour"]');
  await page.eval(`document.querySelectorAll('.pkg-card')[2].setAttribute('data-shot', 'gifts')`);
  await shot(page, "05-gift-route-pickup", '[data-shot="gifts"]');
  await page.eval(`document.querySelector('#tab-money').click()`);
  await shot(page, "06-money-tab", ".proof");
  await page.eval(`document.querySelector('#tab-data').click()`);
  await shot(page, "07-data-tab", ".proof");
  // Reservation with a lost reply, then reconciliation.
  await page.waitFor(`!document.querySelector('#reserve-button').disabled`, { timeout: 20000, what: "the reserve button" });
  await page.click("#reserve-button");
  const seen = new Set();
  const end = Date.now() + 150000;
  while (Date.now() < end) {
    const ledger = await page.eval(`document.querySelector('#ledger').innerText`);
    if (/reconciled/.test(ledger)) break;
    const allow = await page.eval(`!!document.querySelector('.ns-consent button[data-d="allow"]')`);
    if (allow) { await page.click('.ns-consent button[data-d="allow"]'); await sleep(700); continue; }
    const open = await page.eval(`!!document.querySelector('.ns-consent button[data-d="open"]')`);
    if (open) { await page.click('.ns-consent button[data-d="open"]'); await sleep(1500); continue; }
    for (const t of await browser.pages()) {
      if (t.targetId === page.targetId || !t.url.startsWith(ORIGINS.gifts + "/") || seen.has(t.targetId)) continue;
      const popup = await browser.attach(t.targetId);
      await sleep(1200);
      const hasConfirm = await popup.eval(`!![...document.querySelectorAll('button')].find((b) => /Confirm simulated order/.test(b.textContent))`).catch(() => false);
      if (!hasConfirm) continue;
      seen.add(t.targetId);
      await popup.eval(`(() => { const i = document.querySelector('#pickup-name'); if (i) { i.value = 'Rina'; i.dispatchEvent(new Event('input', { bubbles: true })); } })()`);
      await send(popup, "Emulation.setDeviceMetricsOverride", { width: 700, height: 650, deviceScaleFactor: 1, mobile: false });
      await sleep(300);
      const { data } = await send(popup, "Page.captureScreenshot", { format: "png" });
      (await import("node:fs")).writeFileSync(`${OUT}/08-pesisir-confirmation-window.png`, Buffer.from(data, "base64"));
      log("saved", "08-pesisir-confirmation-window");
      await popup.eval(`[...document.querySelectorAll('button')].find((b) => /Confirm simulated order/.test(b.textContent)).setAttribute('data-pick', '1')`);
      await popup.click('[data-pick="1"]');
    }
    await sleep(500);
  }
  await page.eval(`document.querySelector('#tab-transaction').click()`);
  await sleep(400);
  await shot(page, "09-transaction-reconciled", ".proof");
  // Mobile.
  const mobile = await browser.open(`${ORIGINS.hub}/`);
  await viewport(mobile, 390, 844, true);
  await mobile.waitFor(`document.querySelector('#assistant-status').textContent.startsWith('Ready') && !document.querySelector('#demo-button').disabled`, { what: "mobile ready" });
  await mobile.eval(`scrollTo(0, 0)`); await sleep(300);
  await shot(mobile, "10-mobile-hero");
  await mobile.click("#demo-button");
  await allowCards(mobile, DONE);
  await sleep(800);
  await mobile.eval(`document.querySelector('#package').scrollIntoView({ block: "start" })`); await sleep(400);
  await shot(mobile, "11-mobile-package");
  log("errors:", JSON.stringify(browser.errors.slice(0, 5)));
} finally { await browser.close(); }
