// Records a silent screen capture of the live demo for the submission video, paced to
// submission/video-script.md so a voice-over can be laid on top.
//   node tests/browser/record-demo.mjs [out-folder]       (Node 22, Chromium; ORIGINS=prod by default)
// It writes numbered JPEG frames and frames.json (timestamps, URLs, popup frames) to
// <out>/raw, and cues.json with the time of each step. Then run tools/compose-video.py.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { Browser, sleep } from "./drive.mjs";
const ORIGINS = JSON.parse(readFileSync(new URL("../../origins.json", import.meta.url), "utf8"))[process.env.ORIGINS ?? "prod"];
const OUT = process.argv[2] ?? "/tmp/ardianova-video";
const RAW = `${OUT}/raw`;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(RAW, { recursive: true });
const W = 1366, H = 712;                       // page viewport; the composer adds a 56 px address bar
const DONE = `/Complete simulated package/.test(document.querySelector('#package')?.textContent ?? '')`;
const log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(1).padStart(6), ...a);
const T0 = Date.now();
const now = () => (Date.now() - T0) / 1000;
const cues = [];
const skips = [];
const cue = (name) => { cues.push({ t: Number(now().toFixed(1)), name }); log("CUE", name); };

const browser = await Browser.launch({ port: 9540 });
const send = (page, method, params) => browser.client.send(method, params, page.sessionId);
const frames = [];
const state = { hub: null, hubUrl: ORIGINS.hub + "/", popups: new Map(), activePopup: null, stop: false };

const CURSOR = `(() => {
  if (window.__cursor) return;
  const dot = document.createElement("div");
  dot.style.cssText = "position:fixed;z-index:2147483647;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;background:rgba(255,200,0,.55);border:2px solid #fff;box-shadow:0 0 0 2px rgba(0,0,0,.6);pointer-events:none;transition:transform .08s;left:-50px;top:-50px";
  document.documentElement.append(dot);
  addEventListener("mousemove", (e) => { dot.style.left = e.clientX + "px"; dot.style.top = e.clientY + "px"; }, true);
  addEventListener("mousedown", () => { dot.style.transform = "scale(.6)"; }, true);
  addEventListener("mouseup", () => { dot.style.transform = "scale(1)"; }, true);
  window.__cursor = true;
})()`;
const prep = async (page) => { await page.eval(CURSOR).catch(() => {}); await page.eval(`document.documentElement.style.scrollBehavior = "auto"`).catch(() => {}); };

// Frame capture loop: hub page, plus the Pesisir window while it is open.
async function shoot(page, file) {
  // fromSurface:false renders the page itself, so a tab that lost the compositor to a popup still
  // gives a current frame.
  const { data } = await send(page, "Page.captureScreenshot", { format: "jpeg", quality: 72, fromSurface: false });
  writeFileSync(`${RAW}/${file}`, Buffer.from(data, "base64"));
}
async function captureLoop() {
  let n = 0, lastPoll = 0;
  while (!state.stop) {
    const t = now();
    if (t - lastPoll > 0.4 && state.hub) {
      lastPoll = t;
      const open = (await browser.pages()).filter((x) => x.targetId !== state.hub.targetId && x.url.startsWith(ORIGINS.gifts + "/"));
      const ids = new Set(open.map((x) => x.targetId));
      for (const x of open) if (!state.popups.has(x.targetId)) {
        try {
          const p = await browser.attach(x.targetId);
          await send(p, "Emulation.setFocusEmulationEnabled", { enabled: true }).catch(() => {});
          await send(p, "Emulation.setDeviceMetricsOverride", { width: 700, height: 650, deviceScaleFactor: 1, mobile: false }).catch(() => {});
          await prep(p);
          state.popups.set(x.targetId, p);
        } catch { /* closed before attach */ }
      }
      for (const id of [...state.popups.keys()]) if (!ids.has(id)) state.popups.delete(id);
      state.activePopup = [...state.popups.values()].at(-1) ?? null;
      // A page behind a popup stops painting and screenshots return its last frame, so bring the
      // hub back to the front as soon as the popup has closed.
      if (state.activePopup) state.hadPopup = true;
      else if (state.hadPopup) {
        state.hadPopup = false;
        await send(state.hub, "Page.bringToFront", {}).catch(() => {});
        await send(state.hub, "Page.setWebLifecycleState", { state: "active" }).catch(() => {});
        await send(state.hub, "Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false }).catch(() => {});
      }
    }
    if (state.hub) {
      const i = String(n++).padStart(5, "0");
      const rec = { t: Number(t.toFixed(2)), hub: `h${i}.jpg`, hubUrl: state.hubUrl, popup: null, popupUrl: null };
      try {
        await shoot(state.hub, rec.hub);
        if (state.activePopup) {
          try {
            await shoot(state.activePopup, `p${i}.jpg`);
            rec.popup = `p${i}.jpg`;
            rec.popupUrl = await state.activePopup.eval(`location.href`).catch(() => null);
          } catch { /* window just closed */ }
        }
        frames.push(rec);
      } catch { /* page navigating */ }
    }
    await sleep(90);
  }
}

// Small helpers that behave like a visitor.
const FAST = process.env.FAST === "1";
const hold = async (s) => { await sleep(s * 1000 * (FAST ? 0.08 : 1)); };
async function scrollTo(page, selector, block = "start", offset = 0) {
  await page.eval(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return; const r = e.getBoundingClientRect(); const target = scrollY + r.top - ${block === "center" ? "(innerHeight - r.height) / 2" : "16"} + ${offset}; const from = scrollY, steps = 14; let i = 0; const tick = () => { i += 1; scrollTo(0, from + (target - from) * (i / steps)); if (i < steps) requestAnimationFrame(tick); }; tick(); })()`);
  await hold(0.7);
}
async function type(page, selector, text) {
  for (let i = 1; i <= text.length; i += 1) {
    await page.eval(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.value = ${JSON.stringify(text)}.slice(0, ${i}); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await sleep(140);
  }
}
const cardVisible = (page) => page.eval(`!!document.querySelector('.ns-consent button[data-d="allow"]')`);
// Waiting for the sites to answer is fast-forwarded in the final video, and marked as such.
async function waitFor(page, expr, what, timeout = 90000) {
  const from = now();
  await page.waitFor(expr, { timeout, what });
  const to = now();
  if (to - from > 1.5) skips.push({ from: Number((from + 0.3).toFixed(2)), to: Number(to.toFixed(2)), what });
}

// A tab that stops repainting after a popup closed still answers script. Detect it by changing the
// page and checking the picture changes, and try fixes until it does. Logs which one worked.
async function repaints(page) {
  const one = (await send(page, "Page.captureScreenshot", { format: "jpeg", quality: 40, fromSurface: false })).data;
  // A marker fixed to the viewport, so it shows wherever the page is scrolled.
  await page.eval(`(() => { let m = document.getElementById("__probe"); if (!m) { m = document.createElement("div"); m.id = "__probe"; m.style.cssText = "position:fixed;left:0;top:0;width:120px;height:120px;z-index:2147483646;pointer-events:none"; document.body.append(m); } m.style.background = "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0"); })()`);
  await sleep(350);
  const two = (await send(page, "Page.captureScreenshot", { format: "jpeg", quality: 40, fromSurface: false })).data;
  await page.eval(`document.getElementById("__probe")?.remove()`);
  return one !== two;
}
const FIXES = {
  bringToFront: (page) => send(page, "Page.bringToFront", {}),
  activateTarget: (page) => browser.client.send("Target.activateTarget", { targetId: page.targetId }),
  lifecycle: async (page) => { await send(page, "Page.setWebLifecycleState", { state: "frozen" }).catch(() => {}); await send(page, "Page.setWebLifecycleState", { state: "active" }); },
  focusToggle: async (page) => { await send(page, "Emulation.setFocusEmulationEnabled", { enabled: false }); await send(page, "Emulation.setFocusEmulationEnabled", { enabled: true }); },
  metrics: async (page) => { await send(page, "Emulation.clearDeviceMetricsOverride", {}); await send(page, "Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false }); },
  newViewport: (page) => send(page, "Emulation.setDeviceMetricsOverride", { width: W, height: H + 1, deviceScaleFactor: 1, mobile: false }).then(() => send(page, "Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false })),
};
async function ensureFresh(page, where) {
  if (await repaints(page)) { log(`repaint ok (${where})`); return; }
  log(`FROZEN at ${where}`);
  const diag = await page.eval(`new Promise((resolve) => { let frames = 0; const t0 = performance.now(); const tick = () => { frames += 1; if (performance.now() - t0 < 500) requestAnimationFrame(tick); else resolve(JSON.stringify({ visibility: document.visibilityState, focus: document.hasFocus(), rafIn500ms: frames, scrollY, openers: !!window.opener })); }; requestAnimationFrame(tick); setTimeout(() => resolve(JSON.stringify({ visibility: document.visibilityState, focus: document.hasFocus(), rafIn500ms: frames, timedOut: true })), 1500); })`).catch((e) => String(e.message));
  log("  page state:", diag);
  log("  popups known:", state.popups.size, "targets:", JSON.stringify((await browser.pages()).map((t) => t.url.slice(0, 60))));
  for (const [name, fix] of Object.entries(FIXES)) {
    await fix(page).catch((e) => log(`  ${name} threw: ${e.message}`));
    await sleep(500);
    if (await repaints(page)) { log(`  fixed by ${name}`); return; }
    log(`  ${name}: still frozen`);
  }
  throw new Error(`The hub tab stayed frozen at ${where}; no fix worked.`);
}

const capture = captureLoop();
let failed = null;
try {
  // Warm the HTTP cache with each site's public bridge page and runtime, so the hidden bridge
  // frames load inside the runtime's 10 second limit while the screen is being captured.
  for (const origin of [ORIGINS.stay, ORIGINS.tour, ORIGINS.gifts]) {
    const warm = await browser.open(`${origin}/bridge/action-bridge.html`);
    await sleep(2500);
    await send(warm, "Page.close", {}).catch(() => {});
  }
  const page = await browser.open(`${ORIGINS.hub}/`);
  state.hub = page;
  await send(page, "Emulation.setFocusEmulationEnabled", { enabled: true }).catch(() => {});
  await send(page, "Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await waitFor(page, `document.querySelector('#assistant-status').textContent.startsWith('Ready') && !document.querySelector('#demo-button').disabled`, "page ready");
  await prep(page);
  await page.eval(`scrollTo(0, 0)`);

  cue("hero");
  await hold(8.5);

  cue("request");
  await scrollTo(page, ".request", "start", -60);
  await hold(4);

  cue("run demo");
  await page.eval(`document.querySelector('#demo-button').scrollIntoView({ block: "center" })`);
  await hold(1);
  await page.click("#demo-button");
  await prep(page);

  const peers = ["Teras Laut", "Samudra", "Pesisir Karya"];
  for (const [i, name] of peers.entries()) {
    await waitFor(page, `!!document.querySelector('.ns-consent button[data-d="allow"]') || !!document.querySelector('.ns-consent button[data-d="open"]')`, `consent card ${i + 1}`);
    if (!(await cardVisible(page))) throw new Error(`${name}'s bridge frame did not load in time, so the runtime asked to open a window. Retry the take.`);
    await scrollTo(page, ".ns-consent:last-of-type", "center");
    await page.eval(`(() => { const c = [...document.querySelectorAll('.ns-consent')].find((x) => x.querySelector('button[data-d="allow"]')); c?.scrollIntoView({ block: "center" }); })()`);
    cue(`consent ${i + 1}: ${name}`);
    await hold(i === 0 ? 5 : 3.5);
    await page.click('.ns-consent button[data-d="allow"]');
    await hold(1);
  }
  await waitFor(page, DONE, "the package");
  await hold(1);

  cue("tour: high-tide swap");
  await scrollTo(page, ".pkg-card:nth-child(2)", "start", -20);
  await hold(11);

  cue("gifts: route-aware pickup");
  await scrollTo(page, ".pkg-card:nth-child(3)", "start", -20);
  await hold(9);

  cue("score breakdown");
  await scrollTo(page, ".pkg-card:nth-child(1)", "start", 250);
  await hold(3);

  cue("money");
  await page.eval(`document.querySelector('#tab-money').click()`);
  await scrollTo(page, ".proof", "start", -10);
  await hold(9);

  cue("reserve");
  await page.eval(`document.querySelector('#reserve-button').scrollIntoView({ block: "center" })`);
  await hold(1.2);
  await page.click("#reserve-button");
  await waitFor(page, `!!document.querySelector('.ns-consent button[data-d="allow"]')`, "reserve consent");
  await page.eval(`document.querySelector('.ns-consent button[data-d="allow"]').scrollIntoView({ block: "center" })`);
  await hold(2);
  await page.click('.ns-consent button[data-d="allow"]');
  await waitFor(page, `!!document.querySelector('.ns-consent button[data-d="open"]')`, "open-window prompt");
  await page.eval(`document.querySelector('.ns-consent button[data-d="open"]').scrollIntoView({ block: "center" })`);
  await hold(2);
  await page.click('.ns-consent button[data-d="open"]');

  // Pesisir's own window.
  const t1 = Date.now() + 40000;
  while (Date.now() < t1 && ![...state.popups.values()].length) await sleep(200);
  const popup = state.activePopup;
  if (!popup) throw new Error("The Pesisir window did not open.");
  await waitFor(popup, `!!document.querySelector('#pickup-name')`, "pickup name field", 30000);
  cue("pesisir window");
  await hold(4.5);
  await popup.click("#pickup-name");
  await type(popup, "#pickup-name", "Rina");
  await hold(1);
  await popup.eval(`[...document.querySelectorAll('button')].find((b) => /Confirm simulated order/.test(b.textContent)).setAttribute('data-pick', '1')`);
  await popup.click('[data-pick="1"]');
  cue("reply lost");
  await hold(3);
  await sleep(2500);
  await ensureFresh(page, "after the confirmation window closed");

  // The hub asks once more to open the window for the status read.
  await waitFor(page, `!!document.querySelector('.ns-consent button[data-d="open"]')`, "second open-window prompt", 60000);
  await page.eval(`document.querySelector('.ns-consent button[data-d="open"]').scrollIntoView({ block: "center" })`);
  await hold(2);
  await page.click('.ns-consent button[data-d="open"]');
  await waitFor(page, `/reconciled/.test(document.querySelector('#ledger').innerText)`, "reconciliation", 60000);
  await hold(1);
  await sleep(2500);
  await ensureFresh(page, "after the status window closed");
  cue("transaction: reconciled");
  await page.eval(`document.querySelector('#tab-transaction').click()`);
  await scrollTo(page, ".proof", "start", -10);
  await hold(6.5);

  await ensureFresh(page, "before the Data tab");
  cue("data: only four sites");
  await page.eval(`document.querySelector('#tab-data').click()`);
  await scrollTo(page, ".proof", "start", -10);
  await hold(4.5);

  cue("partner kit");
  state.hubUrl = `${ORIGINS.hub}/partner-kit.html`;
  await send(page, "Page.navigate", { url: state.hubUrl });
  await sleep(1500);
  await prep(page);
  await hold(3);
  cue("end");
} catch (error) {
  failed = error;
  log("FAILED:", error.message);
} finally {
  state.stop = true;
  await capture;
  const errors = browser.errors.filter((e) => !/favicon/i.test(e.text));
  const start = cues.find((c) => c.name === "hero")?.t ?? 0, end = cues.find((c) => c.name === "end")?.t ?? now();
  writeFileSync(`${OUT}/frames.json`, JSON.stringify({ width: W, height: H, start, end, skips, frames }));
  writeFileSync(`${OUT}/cues.json`, JSON.stringify(cues, null, 1));
  log(`frames: ${frames.length}, duration: ${now().toFixed(1)} s, page errors: ${errors.length}`);
  if (errors.length) log(JSON.stringify(errors.slice(0, 4)));
  await browser.close();
}
process.exitCode = failed ? 1 : 0;
