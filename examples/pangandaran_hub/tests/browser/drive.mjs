// Drives a real headless Chrome with real mouse events. Needs Node 22 (global WebSocket),
// Chrome or Chromium, and the four demo sites on 127.0.0.1:8090-8093. Not part of `npm test`.
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, statSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { CdpClient } from "../../../../tests/linking/chrome/cdp_client.mjs";

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findChrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const base = join(homedir(), ".cache", "ms-playwright");
  for (const dir of readdirSync(base).filter((d) => d.startsWith("chromium-"))) {
    const exe = join(base, dir, "chrome-linux64", "chrome");
    try { if (statSync(exe).isFile()) return exe; } catch { /* next */ }
  }
  throw new Error("Chrome not found. Set CHROME to a Chrome or Chromium binary.");
}

export class Browser {
  static async launch({ port = 9444 } = {}) {
    const profile = mkdtempSync(join(tmpdir(), "ardianova-chrome-"));
    const chrome = spawn(findChrome(), ["--headless=new", "--no-sandbox", "--disable-gpu", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--window-size=1280,1800", "about:blank"], { stdio: "ignore" });
    for (let i = 0; i < 60; i += 1) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch { await sleep(250); } }
    const client = await CdpClient.connect(port);
    return new Browser(chrome, client);
  }

  constructor(chrome, client) {
    this.chrome = chrome; this.client = client; this.requests = []; this.errors = []; this.targets = new Map(); this.sessions = new Map();
    client.onEvent((event) => this.onEvent(event));
  }

  onEvent(e) {
    const where = e.sessionId ? this.sessions.get(e.sessionId) ?? e.sessionId : "browser";
    if (e.method === "Network.requestWillBeSent") { this.requests.push({ where, url: e.params.request.url, method: e.params.request.method }); this.byId ??= new Map(); this.byId.set(e.params.requestId, e.params.request.url); }
    if (e.method === "Runtime.exceptionThrown") this.errors.push({ where, text: e.params.exceptionDetails.exception?.description ?? e.params.exceptionDetails.text });
    if (e.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(e.params.type)) this.errors.push({ where, text: `${e.params.type}: ${e.params.args.map((a) => a.value ?? a.description ?? "").join(" ")}` });
    if (e.method === "Network.loadingFailed" && !e.params.canceled) this.errors.push({ where, text: `network failed: ${e.params.errorText} ${e.params.blockedReason ?? ""} ${e.params.corsErrorStatus?.corsError ?? ""} ${this.byId?.get(e.params.requestId) ?? ""}` });
    if (e.method === "Target.attachedToTarget") {
      const { sessionId, targetInfo } = e.params;
      this.sessions.set(sessionId, `${targetInfo.type}:${targetInfo.url}`);
      this.enable(sessionId).catch(() => {});
    }
  }

  async enable(sessionId) {
    for (const m of ["Network.enable", "Runtime.enable", "Page.enable"]) await this.client.send(m, {}, sessionId).catch(() => {});
    await this.client.send("Target.setAutoAttach", { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, sessionId).catch(() => {});
    await this.client.send("Runtime.runIfWaitingForDebugger", {}, sessionId).catch(() => {});
  }

  async open(url) {
    const { targetId } = await this.client.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await this.client.send("Target.attachToTarget", { targetId, flatten: true });
    this.sessions.set(sessionId, "page");
    await this.enable(sessionId);
    await this.client.send("Target.setDiscoverTargets", { discover: true });
    await this.client.send("Page.navigate", { url }, sessionId);
    return new Page(this, sessionId, targetId);
  }

  /** Pages other than the opener, such as a popup window a business opened. */
  async pages() {
    const { targetInfos } = await this.client.send("Target.getTargets");
    return targetInfos.filter((t) => t.type === "page" && t.url !== "about:blank");
  }

  async attach(targetId) {
    const { sessionId } = await this.client.send("Target.attachToTarget", { targetId, flatten: true });
    this.sessions.set(sessionId, "popup");
    await this.enable(sessionId);
    return new Page(this, sessionId, targetId);
  }

  async close() { this.client.close(); this.chrome.kill(); }
}

export class Page {
  constructor(browser, sessionId, targetId) { this.browser = browser; this.sessionId = sessionId; this.targetId = targetId; }
  eval(expression) { return this.browser.client.evaluate(this.sessionId, expression); }
  async waitFor(expression, { timeout = 30000, step = 250, what = expression } = {}) {
    const end = Date.now() + timeout;
    while (Date.now() < end) { try { if (await this.eval(expression)) return true; } catch { /* page still loading */ } await sleep(step); }
    throw new Error(`Timed out waiting for ${what}`);
  }
  /** A real mouse click on the first element matching `selector`, so the browser sees a user gesture. */
  async click(selector) {
    const rect = await this.eval(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; })()`);
    if (!rect) throw new Error(`No element ${selector}`);
    const send = (type) => this.browser.client.send("Input.dispatchMouseEvent", { type, x: rect.x, y: rect.y, button: "left", clickCount: 1 }, this.sessionId);
    await send("mouseMoved"); await send("mousePressed"); await send("mouseReleased");
  }
  async screenshot(path) {
    const { data } = await this.browser.client.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true }, this.sessionId);
    const { writeFileSync } = await import("node:fs");
    writeFileSync(path, Buffer.from(data, "base64"));
  }
}
