// Pangandaran Hub page. It boots the unchanged agent runtime, adds the one-click
// zero-API Instant Demo (a scripted local model, clearly labelled), the optional Live AI mode,
// the package and money view, the proof panels and the caller-side Outcome Ledger.
import { LlmClient } from "./runtime/llm.js";
import { DEMO_LABEL, DEMO_PROMPT, DEMO_RESERVE_PROMPT } from "./js/demo-script.js";
import { disableDemoModel, enableDemoModel } from "./js/demo-model.js";
import { renderLedger, renderMoneyProof, renderPackage } from "./js/package-view.js";
import { initTabs } from "./js/proof-tabs.js";
import { demoRequest } from "./js/requests.js";
import { formatIdr } from "./js/format.js";
import { HUB_ORIGIN, PEERS } from "./js/peers.js";
import { noticeForTraceEvent } from "./js/provider-notice.js";
import { appendInert, renderInert } from "./js/render.js";
import { installRedirectRefusal, installRequestGuard } from "./js/request-guard.js";
import { installProviderTuning } from "./js/provider-tuning.js";
import { PeerReceipts } from "./js/peer-receipts.js";
import { applyToEngine, ProviderStore, SettingsModal } from "./js/settings-modal.js";
import { ConciergeState } from "./js/state.js";
import { createTracePanel } from "./js/trace-panel.js";

const $ = (selector) => document.querySelector(selector);
const peerNetworks = new Map(Object.values(PEERS).map((p) => [p.network, p]));

export class Concierge {
  static engine = null;
  static mode = "idle";
  static running = false;
  static guard = null;
  static store = null;
  static modal = null;
  static seen = new Map();
  static contacted = new Map();
  static realMock = false;

  static renderSites() {
    const roles = {
      "teras-laut": "Fictional guesthouse. Owns rooms, prices and availability.",
      "samudra-tours": "Fictional tour operator. Owns routes, safety rules and tour prices.",
      "pesisir-karya": "Fictional UMKM collective. Owns products, stock and pickup reservations.",
    };
    const list = $("#sites");
    const own = document.createElement("li");
    appendInert(own, "h3", "Pangandaran Hub (this site)");
    appendInert(own, "p", "Coordinates the others. Owns no business data. Ranks by visible rules and discloses its fees.", "small");
    list.append(own);
    for (const peer of Object.values(PEERS)) {
      const item = document.createElement("li");
      appendInert(item, "h3", peer.name);
      appendInert(item, "p", roles[peer.id], "small");
      const link = document.createElement("a");
      link.href = `${peer.origin}/`;
      link.rel = "noopener noreferrer";
      link.textContent = `${peer.origin}/`;
      item.append(link);
      list.append(item);
    }
  }

  static setMode(mode) {
    Concierge.mode = mode;
    renderInert($("#mode-label"), mode === "demo" ? `Mode: Instant Demo — ${DEMO_LABEL}` : mode === "live" ? "Mode: Live AI — your own model and key" : "Mode: choose Instant Demo or Live AI.");
    for (const [id, on] of [["#mode-demo", mode === "demo"], ["#mode-live", mode === "live"]]) $(id).setAttribute("aria-pressed", String(on));
    Concierge.refreshButtons();
  }

  static renderRequest() {
    const r = demoRequest();
    const rows = [["Stay", `${r.checkIn} to ${r.checkOut} (${r.nights} nights), ${r.partySize} people`], ["Tour", `${r.tourLength}, ${r.tourPreferences.join(", ")}`], ["Gifts", `no ${r.excludedIngredients.join(", ")}, not fragile, shelf life ${r.minShelfLifeDays}+ days`], ["Package budget", formatIdr(r.packageBudgetIdr)]];
    const dl = $("#request-summary");
    dl.replaceChildren();
    for (const [k, v] of rows) { appendInert(dl, "dt", k); appendInert(dl, "dd", v); }
  }

  static refreshButtons() {
    const hasBundle = Boolean(ConciergeState.shared.package?.gifts?.bundle);
    const wrongOrigin = location.origin !== HUB_ORIGIN;
    $("#demo-button").disabled = wrongOrigin || Concierge.running || !Concierge.engine;
    $("#live-button").disabled = Concierge.running || !Concierge.engine;
    $("#mode-demo").disabled = $("#demo-button").disabled;
    $("#mode-live").disabled = $("#live-button").disabled;
    $("#reserve-button").disabled = Concierge.running || Concierge.mode !== "demo" || !hasBundle;
  }

  static sendPrompt(prompt) {
    const input = $("#ns-input"), send = $("#ns-send");
    if (!input || !send) return false;
    input.value = prompt;
    send.click();
    return true;
  }

  static newChat() {
    $("#ns-newchat")?.click();
    ConciergeState.shared.reset();
    PeerReceipts.reset();
    Concierge.seen.clear();
    Concierge.contacted.clear();
  }

  static startDemo() {
    if (Concierge.running || !Concierge.engine) return;
    Concierge.newChat();
    enableDemoModel(LlmClient);
    Concierge.engine.mockLLM = true;
    Concierge.guard?.uninstall();
    const origins = [location.origin, ...Object.values(PEERS).map((p) => p.origin)];
    Concierge.guard = installRequestGuard({ allowedOrigins: origins });
    Concierge.setMode("demo");
    Concierge.showNotice("");
    Concierge.sendPrompt(DEMO_PROMPT);
    $("#demo").scrollIntoView({ behavior: "smooth" });
  }

  static startReserve() {
    if (Concierge.running || Concierge.mode !== "demo") return;
    Concierge.sendPrompt(DEMO_RESERVE_PROMPT);
  }

  static startLive() {
    if (Concierge.running || !Concierge.engine) return;
    Concierge.newChat();
    disableDemoModel(LlmClient);
    Concierge.engine.mockLLM = Concierge.realMock;
    Concierge.guard?.uninstall();
    Concierge.guard = null;
    Concierge.setMode("live");
    if (!Concierge.store.hasKey()) Concierge.modal.open($("#live-button"));
    $("#demo").scrollIntoView({ behavior: "smooth" });
  }

  static showWrongOrigin() {
    const notice = document.createElement("p");
    notice.className = "notice";
    notice.id = "wrong-origin";
    notice.setAttribute("role", "alert");
    appendInert(notice, "strong", "Wrong address. ");
    appendInert(notice, "span", `The businesses only answer ${HUB_ORIGIN}, so the demo will not work at ${location.origin}. `);
    const link = document.createElement("a");
    link.href = `${HUB_ORIGIN}${location.pathname}`;
    link.textContent = `Open ${HUB_ORIGIN}/`;
    notice.append(link);
    $("#demo").prepend(notice);
  }
  static showNotice(text) {
    const notice = $("#provider-notice");
    renderInert(notice, text);
    notice.hidden = !text;
  }

  static onTrace(event) {
    if (event.kind === "run" && event.phase === "start") {
      if (!event.parent) PeerReceipts.reset();
      Concierge.running = true;
      Concierge.showNotice("");
      Concierge.refreshButtons();
    } else if (event.kind === "run" && event.phase === "end") {
      Concierge.running = false;
      Concierge.refreshButtons();
    }
    if (event.kind === "tool" && event.phase === "start" && peerNetworks.has(event.tool)) {
      let fields = null;
      try { fields = Object.keys(JSON.parse(event.args?.request ?? "")); } catch { fields = null; }
      Concierge.contacted.set(event.tool, fields);
      Concierge.renderProof();
    }
    const notice = noticeForTraceEvent(event);
    if (notice) Concierge.showNotice(notice);
  }

  static renderState() {
    const state = ConciergeState.shared;
    renderPackage($("#package"), state.package);
    for (const entry of state.ledger.entries.values()) {
      const history = Concierge.seen.get(entry.requestId) ?? [];
      if (history.at(-1) !== entry.status) Concierge.seen.set(entry.requestId, [...history, entry.status]);
    }
    renderMoneyProof($("#proof-money"), state.package);
    renderLedger($("#ledger"), state.ledger, Concierge.seen);
    Concierge.renderProof();
    Concierge.refreshButtons();
  }

  static renderProof() {
    const root = $("#proof-data");
    root.replaceChildren();
    const provider = Concierge.mode === "demo" ? "none (scripted local demo)" : Concierge.store.hasKey() ? new URL(Concierge.store.load().baseUrl).host : "none yet";
    const list = document.createElement("ul");
    appendInert(list, "li", `Mode: ${Concierge.mode === "demo" ? DEMO_LABEL : Concierge.mode === "live" ? "Live AI" : "not started"}`);
    appendInert(list, "li", `Caller: ${location.origin}`);
    appendInert(list, "li", `Model provider receiving a key: ${provider}`);
    if (Concierge.guard) appendInert(list, "li", `Requests made by this page during the demo: ${Concierge.guard.origins().join(", ") || "none yet"}; blocked: ${Concierge.guard.blocked.length}`);
    root.append(list);
    if (!Concierge.contacted.size) return appendInert(root, "p", "No business has been contacted yet.", "small");
    appendInert(root, "h3", "Fields each business actually received");
    const peers = document.createElement("ul");
    for (const [network, fields] of Concierge.contacted) {
      const peer = peerNetworks.get(network);
      appendInert(peers, "li", `${peer.name} (${peer.origin}): ${fields ? fields.join(", ") : "an unstructured request"}`);
    }
    root.append(peers);
    appendInert(root, "p", "Never sent to any business: model key, name, email, phone, another business's reply, the conversation.", "small");
  }

  static async start() {
    installRedirectRefusal({ origins: Object.values(PEERS).map((p) => p.origin) });
    installProviderTuning();
    if (location.origin !== HUB_ORIGIN) Concierge.showWrongOrigin();
    Concierge.renderSites();
    Concierge.renderRequest();
    initTabs($("#proof-tabs"));
    Concierge.store = new ProviderStore();
    Concierge.modal = new SettingsModal({
      store: Concierge.store,
      onSave: (setup) => {
        if (Concierge.engine) applyToEngine(Concierge.engine, setup);
        Concierge.realMock = false;
        renderInert($("#assistant-status"), "Live AI connected.");
        Concierge.showNotice("");
      },
      onClear: () => { if (Concierge.engine) applyToEngine(Concierge.engine, { baseUrl: "", model: "", apiKey: "" }); },
    });
    $("#settings-button").addEventListener("click", () => Concierge.modal.open($("#settings-button")));
    $("#demo-button").addEventListener("click", Concierge.startDemo);
    $("#live-button").addEventListener("click", Concierge.startLive);
    $("#mode-demo").addEventListener("click", Concierge.startDemo);
    $("#mode-live").addEventListener("click", Concierge.startLive);
    $("#reserve-button").addEventListener("click", Concierge.startReserve);
    ConciergeState.shared.subscribe(Concierge.renderState);
    Concierge.refreshButtons();
    const status = $("#assistant-status");
    try {
      const base = new URL("./", import.meta.url).href;
      const saved = Concierge.store.load();
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: base,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href,
        ...(saved.apiKey ? { byokKey: saved.apiKey, router: saved.baseUrl, model: saved.model } : {}),
      });
      Concierge.engine = booted.engine;
      PeerReceipts.watch(booted.engine.actions, Object.values(PEERS).map((p) => p.origin));
      Concierge.realMock = Boolean(booted.engine.mockLLM);
      const greeting = document.querySelector("#ns-msgs .ns-msg.bot");
      if (greeting) renderInert(greeting, "Press “Run complete demo” above, or switch to Live AI to ask your own question. Each business asks for your approval before it is contacted.");
      createTracePanel(booted.engine.trace, $("#trace"), { getKey: () => Concierge.store.load().apiKey });
      booted.engine.trace.addEventListener("event", (e) => Concierge.onTrace(e.detail));
      renderInert(status, "Ready. The demo needs no account or API key.");
      Concierge.refreshButtons();
    } catch (error) {
      renderInert(status, "The assistant is unavailable. You can still read about the four sites below.");
      console.error("Concierge startup failed", error);
    }
  }
}

if (typeof window !== "undefined") await Concierge.start();
