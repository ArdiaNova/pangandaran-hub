// Live AI run against a real tool-capable model (tasks 1.4, 14.4, 15.2):
//   node tests/browser/run-live.mjs [runs]        (Node 22, Chromium, four sites on 8090-8093)
// Reads LLM_BASE_URL, LLM_MODEL and LLM_API_KEY from ~/.config/ardianova/llm.env. The key goes
// into the page's own settings through the browser and is never printed. Results are appended
// to /tmp/ardianova-live.jsonl.
import { appendFileSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { Browser, sleep } from "./drive.mjs";
const env = Object.fromEntries(readFileSync(`${homedir()}/.config/ardianova/llm.env`, "utf8").split("\n").filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]));
if (process.env.MODEL) env.LLM_MODEL = process.env.MODEL;
const RUNS = Number(process.argv[2] ?? 1);
const SITE = process.env.SITE ?? "http://127.0.0.1:8090/";
const OUT = process.env.OUT ?? "/tmp/ardianova-live.jsonl";
const BAD_KEY = process.env.BAD_KEY === "1";
const LLM_HOST = new URL(env.LLM_BASE_URL).host;
const DONE = `/Complete simulated package|Partial package|Draft/.test(document.querySelector('#package')?.textContent ?? '')`;
const addDays = (d, n) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const today = new Date(); const t0 = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
const PROMPT = `Plan my trip with all three businesses. Everything you need is here, so please do not ask me questions. Stay: check in ${addDays(t0, 2)}, check out ${addDays(t0, 4)}, 4 people, no accessibility needs, accommodation budget Rp 900,000. Tour: full day, preferences nature, water and sunset, tour budget Rp 600,000. Gifts: no peanuts, not fragile, shelf life at least 7 days, gift budget Rp 300,000. Total package budget Rp 2,000,000.`;

async function oneRun(n) {
  const browser = await Browser.launch({ port: 9460 + n });
  const authHosts = new Set(), statuses = [], ids = new Map(), callStart = new Map(), latencies = [];
  browser.client.onEvent((e) => {
    if (e.method === "Network.requestWillBeSent") {
      const host = new URL(e.params.request.url).host;
      ids.set(e.params.requestId, host);
      if (host === LLM_HOST && e.params.request.method === "POST") callStart.set(e.params.requestId, e.params.timestamp);
      if (Object.keys(e.params.request.headers ?? {}).some((h) => h.toLowerCase() === "authorization")) authHosts.add(host);
    }
    if (e.method === "Network.requestWillBeSentExtraInfo" && Object.keys(e.params.headers ?? {}).some((h) => h.toLowerCase() === "authorization")) { const h = ids.get(e.params.requestId); if (h) authHosts.add(h); }
    if (e.method === "Network.loadingFinished" && callStart.has(e.params.requestId)) latencies.push(Number((e.params.timestamp - callStart.get(e.params.requestId)).toFixed(1)));
    if (e.method === "Network.responseReceived" && ids.get(e.params.requestId) === LLM_HOST && e.params.response.url.includes("/chat/completions")) statuses.push(e.params.response.status);
  });
  const page = await browser.open(SITE);
  const started = Date.now();
  const result = { run: n, model: env.LLM_MODEL, ok: false };
  try {
    await page.waitFor(`document.querySelector('#assistant-status').textContent.startsWith('Ready')`, { what: "ready" });
    const setup = JSON.stringify({ baseUrl: env.LLM_BASE_URL, model: env.LLM_MODEL, apiKey: BAD_KEY ? "wrong-key-for-test" : env.LLM_API_KEY });
    await page.eval(`localStorage.setItem("pangandaran_hub.provider", ${JSON.stringify(setup)})`);
    await page.eval(`location.reload()`);
    await sleep(1500);
    await page.waitFor(`document.querySelector('#assistant-status').textContent.startsWith('Ready') && !document.querySelector('#mode-live').disabled`, { what: "ready after reload" });
    await page.click("#mode-live");
    await sleep(500);
    await page.eval(`(() => { const i = document.querySelector('#ns-input'); i.value = ${JSON.stringify(PROMPT)}; document.querySelector('#ns-send').click(); })()`);
    const consent = [];
    const end = Date.now() + 240000;
    while (Date.now() < end) {
      if (await page.eval(DONE)) break;
      const card = await page.eval(`(() => { const c = [...document.querySelectorAll('.ns-consent')].find((x) => x.querySelector('button[data-d="allow"]')); return c ? c.innerText : null; })()`);
      if (card) { consent.push((card.match(/127\.0\.0\.1:(\d+)/) ?? [])[1] ?? "?"); await page.click('.ns-consent button[data-d="allow"]'); await sleep(700); continue; }
      if (BAD_KEY && Date.now() - started > 30000) break;
      await sleep(500);
    }
    result.ok = Boolean(await page.eval(DONE));
    result.seconds = Math.round((Date.now() - started) / 1000);
    result.consentPorts = consent;
    result.package = result.ok ? (await page.eval(`document.querySelector("#package").innerText`)).slice(0, 1800) : null;
    result.notice = await page.eval(`document.querySelector('#provider-notice').hidden ? null : document.querySelector('#provider-notice').innerText`);
    result.chatTail = (await page.eval(`document.querySelector('#ns-msgs').innerText`)).slice(-400);
    result.modelCalls = statuses.length;
    result.providerStatuses = [...new Set(statuses)];
    result.hostsReceivingKey = [...authHosts];
    result.callSeconds = latencies.length ? { n: latencies.length, median: latencies.slice().sort((a, b) => a - b)[latencies.length >> 1], max: Math.max(...latencies), total: Number(latencies.reduce((a, b) => a + b, 0).toFixed(1)) } : null;
    result.pageOrigins = [...new Set(browser.requests.map((r) => new URL(r.url).origin).filter((o) => o.startsWith("http")))];
    result.errors = browser.errors.map((e) => e.text.slice(0, 160)).slice(0, 5);
  } catch (error) { result.error = error.message; } finally { await browser.close(); }
  appendFileSync(OUT, JSON.stringify(result) + "\n");
  console.log(JSON.stringify({ ...result, chatTail: undefined }));
  return result;
}
for (let n = 1; n <= RUNS; n += 1) await oneRun(n);
