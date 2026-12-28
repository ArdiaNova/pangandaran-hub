// Page script: shows the spots and prices, boots the agent runtime and wires the site layer
// (Settings modal, Quick Try chips, Live Agent Trace panel, booking confirmation dialog).
// It reads the runtime's trace bus and changes nothing in runtime/.
import { checkBooking } from "./js/booking.js";
import { ChipController, renderChips } from "./js/chips.js";
import { DataStore } from "./js/data-store.js";
import { formatIdr, formatUsd } from "./js/format.js";
import { noticeForTraceEvent } from "./js/provider-notice.js";
import { appendInert, renderInert } from "./js/render.js";
import { applyToEngine, ProviderStore, SettingsModal } from "./js/settings-modal.js";
import { TourState } from "./js/tour-state.js";
import { createTracePanel } from "./js/trace-panel.js";

const BEST_TIME = { sunrise: "Sunrise", morning: "Morning", midday: "Midday", afternoon: "Afternoon", sunset: "Sunset" };

/** Shows the catalogue, price list and photo credits from the data files. Needs no runtime. */
export class CatalogueView {
  static async render() {
    const [spots, prices] = await Promise.all([DataStore.spots(), DataStore.prices()]);
    // Photos are optional: the cards and prices still show without them.
    const credits = await DataStore.get("credits").then((d) => d.credits, () => ({}));
    CatalogueView.renderSpots(document.querySelector("#spots"), spots, credits);
    CatalogueView.renderPrices(document.querySelector("#prices"), prices);
    CatalogueView.renderCredits(document.querySelector("#credits"), spots, credits);
  }

  static renderSpots(container, spots, credits = {}) {
    container.replaceChildren(...spots.map((spot) => {
      const card = document.createElement("article");
      card.className = "card spot";
      if (credits[spot.id]) {
        const photo = document.createElement("img");
        photo.src = credits[spot.id].file;
        photo.alt = `${spot.name}: ${spot.description}`;
        photo.loading = "lazy";
        card.append(photo);
      }
      const body = document.createElement("div");
      body.className = "card-body";
      appendInert(body, "h3", spot.name);
      appendInert(body, "p", `${spot.area}. Best at ${BEST_TIME[spot.bestTime].toLowerCase()}. Open ${spot.opens} to ${spot.closes} WIB.`, "muted");
      appendInert(body, "p", spot.description);
      const list = document.createElement("ul");
      for (const a of spot.activities) {
        appendInert(list, "li", `${a.name} (${a.type}, ${a.durationMin} min)`);
      }
      body.append(list);
      card.append(body);
      return card;
    }));
  }

  static renderCredits(container, spots, credits) {
    const names = { hero: "Header photo", ...Object.fromEntries(spots.map((s) => [s.id, s.name])) };
    container.replaceChildren(...Object.entries(credits).map(([id, c]) => {
      const item = document.createElement("li");
      appendInert(item, "span", `${names[id] ?? id}: "${c.title}" by ${c.author}, ${c.license}. `);
      // Only a link to Wikimedia Commons is ever made from the data file.
      if (typeof c.page === "string" && c.page.startsWith("https://commons.wikimedia.org/")) {
        const link = document.createElement("a");
        link.href = c.page;
        link.rel = "noopener noreferrer";
        link.textContent = "Source";
        item.append(link);
      }
      return item;
    }));
  }

  static renderPrices(container, prices) {
    const rows = [
      [prices.boatRental.label, `${formatIdr(prices.boatRental.unitIdr)} per boat of up to ${prices.boatRental.capacity}`, prices.boatRental.unitIdr],
      ...prices.parkTickets.map((t) => [t.label, `${formatIdr(t.unitIdr)} per person`, t.unitIdr]),
      [prices.guideFee.label, `${formatIdr(prices.guideFee.unitIdr)} per day`, prices.guideFee.unitIdr],
      ...prices.transport.map((t) => [t.label, t.unitIdr ? `${formatIdr(t.unitIdr)} per ${t.per}` : "Free", t.unitIdr]),
    ];
    const table = document.createElement("table");
    const body = document.createElement("tbody");
    for (const [item, price, idr] of rows) {
      const tr = document.createElement("tr");
      appendInert(tr, "th", item);
      appendInert(tr, "td", idr ? `${price} (${formatUsd(idr / prices.usdRate)})` : price);
      body.append(tr);
    }
    table.append(body);
    container.replaceChildren(table);
    appendInert(container, "p", `USD amounts are estimates at Rp ${prices.usdRate} per $1. No payment is taken.`, "muted");
  }
}

class AssistantMount {
  /** Words for the confirmation dialog of each irreversible action of this page. */
  static DIALOGS = {
    confirm_booking: {
      title: "Confirm this simulated booking?",
      sentence: "We will create a booking reference for the tour below. No payment is taken and the booking is a simulation.",
      confirm: "Confirm booking",
      decline: "Don't book",
    },
  };

  static engine = null;
  static store = null;
  static modal = null;
  static chips = null;
  static setChipsDisabled = () => {};

  static async start() {
    // The catalogue and prices come first, so they show even when the runtime fails.
    try {
      await CatalogueView.render();
    } catch (error) {
      console.error("Could not load the catalogue", error);
    }
    AssistantMount.store = new ProviderStore();
    AssistantMount.buildSettings();
    const status = document.querySelector("#assistant-status");
    try {
      const siteBase = new URL("./", import.meta.url).href;
      const saved = AssistantMount.store.load();
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
        // Only a saved key is passed. Without one the runtime asks for none and sends no request.
        ...(saved.apiKey ? { byokKey: saved.apiKey, router: saved.baseUrl, model: saved.model } : {}),
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.greet();
      AssistantMount.buildTrace(booted.engine.trace);
      AssistantMount.buildChips();
      renderInert(status, AssistantMount.hasKey()
        ? "Assistant connected to this page."
        : "Assistant needs your model provider key. Open Settings to add it.");
      return booted.engine;
    } catch (error) {
      // The page keeps working without the assistant.
      renderInert(status, "The assistant is unavailable. You can still browse the spots, prices and policies.");
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /** Replaces the runtime's general first message, which points to a settings panel this page hides. */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) renderInert(first, AssistantMount.GREETING);
  }

  static GREETING = "Hello! Tell me how long you have, your date and party size, and what you like. I plan the route, check tide and weather, and price the tour. Add your model key in Settings first, or try one of the prompts above.";

  static hasKey() {
    return AssistantMount.store.hasKey();
  }

  static buildSettings() {
    AssistantMount.modal = new SettingsModal({
      store: AssistantMount.store,
      onSave: (setup) => {
        if (AssistantMount.engine) applyToEngine(AssistantMount.engine, setup);
        renderInert(document.querySelector("#assistant-status"), "Assistant connected to this page.");
        AssistantMount.showNotice("");
        AssistantMount.chips?.keySaved();
      },
      onClear: () => {
        if (AssistantMount.engine) applyToEngine(AssistantMount.engine, { baseUrl: "", model: "", apiKey: "" });
        renderInert(document.querySelector("#assistant-status"), "Assistant needs your model provider key. Open Settings to add it.");
      },
    });
    const button = document.querySelector("#settings-button");
    button.addEventListener("click", () => AssistantMount.modal.open(button));
  }

  static buildTrace(trace) {
    createTracePanel(trace, document.querySelector("#trace"), { getKey: () => AssistantMount.store.load().apiKey });
    trace.addEventListener("event", (e) => {
      const event = e.detail;
      if (event.kind === "run" && event.phase === "start") {
        AssistantMount.showNotice("");
        AssistantMount.setChipsDisabled(true);
      } else if (event.kind === "run" && (event.phase === "end")) {
        AssistantMount.setChipsDisabled(false);
      }
      const notice = noticeForTraceEvent(event);
      if (notice) AssistantMount.showNotice(notice);
    });
  }

  static buildChips() {
    AssistantMount.chips = new ChipController({
      hasKey: AssistantMount.hasKey,
      submit: AssistantMount.sendPrompt,
      openSettings: () => AssistantMount.modal.open(document.querySelector("#settings-button")),
    });
    AssistantMount.setChipsDisabled = renderChips(document.querySelector("#chips"), AssistantMount.chips);
  }

  /** Types the prompt into the runtime's chat box and sends it, as the visitor would. */
  static sendPrompt(prompt) {
    const input = document.querySelector("#ns-input");
    const send = document.querySelector("#ns-send");
    if (!input || !send) return false;
    input.value = prompt;
    send.click();
    return true;
  }

  static showNotice(text) {
    const notice = document.querySelector("#provider-notice");
    renderInert(notice, text);
    notice.hidden = !text;
  }

  /**
   * Asks the visitor to confirm actions before they run. This page's booking gets this page's
   * dialog. Anything else gets the runtime's own dialog.
   */
  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (items.length > 1 && items.some((i) => i.origin === pageOrigin && Object.hasOwn(AssistantMount.DIALOGS, i.action))) {
      throw new Error("Nothing ran. The booking needs its own confirmation, so ask the assistant to do that on its own.");
    }
    if (!(own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action))) {
      return AssistantMount.defaultReview(items);
    }
    const content = await AssistantMount.dialogContent(items[0]);
    // A dialog would offer a button that cannot work, so the runtime gets the reason instead.
    if (content.refusal) throw new Error(content.refusal);
    return new Promise((resolve) => AssistantMount.openDialog(content, resolve));
  }

  /** What the dialog says, as data. The details come from the page's own booking check. */
  static async dialogContent(item) {
    const check = checkBooking(TourState.shared, await DataStore.spots(), item.arguments.expected_total_idr);
    return {
      ...AssistantMount.DIALOGS[item.action],
      details: check.ok ? check.summary : [],
      refusal: check.ok ? undefined : check.reason,
      exact: `${item.action} on ${item.origin} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`,
    };
  }

  static openDialog(content, resolve) {
    const dialog = document.createElement("dialog");
    dialog.className = "assistant-review";
    dialog.setAttribute("aria-labelledby", "assistant-review-title");
    const heading = document.createElement("h2");
    heading.id = "assistant-review-title";
    renderInert(heading, content.title);
    // Focus starts on the heading, which Enter cannot activate, so a stray Enter confirms nothing.
    heading.tabIndex = -1;
    heading.autofocus = true;
    const sentence = document.createElement("p");
    renderInert(sentence, content.sentence);
    dialog.append(heading, sentence);
    const list = document.createElement("dl");
    for (const [label, value] of content.details) {
      appendInert(list, "dt", label);
      appendInert(list, "dd", value);
    }
    dialog.append(list);
    const exact = document.createElement("details");
    appendInert(exact, "summary", "Technical details");
    appendInert(exact, "pre", content.exact);
    const confirmButton = document.createElement("button");
    renderInert(confirmButton, content.confirm);
    confirmButton.addEventListener("click", () => dialog.close("confirm"));
    const declineButton = document.createElement("button");
    declineButton.className = "assistant-decline";
    renderInert(declineButton, content.decline);
    declineButton.addEventListener("click", () => dialog.close("decline"));
    // Escape also closes the dialog, without "confirm".
    dialog.addEventListener("close", () => {
      dialog.remove();
      resolve(dialog.returnValue === "confirm");
    });
    dialog.append(exact, confirmButton, declineButton);
    document.body.append(dialog);
    dialog.showModal();
  }
}

// Boot only in a browser. Node tests import this file to check the dialog's words.
if (typeof window !== "undefined") {
  await AssistantMount.start();
}

export { AssistantMount };
