// The pickup reservation another site may start. It runs in a window on this site that the
// visitor sees. The window shows what will be reserved, asks for the pickup name here (the
// calling assistant never receives it), and only then writes. If the reply is lost after the
// order is saved, the window says so and the caller gets an unknown outcome, never a retry.
import { formatIdr } from "../js/format.js";
import { UnknownOutcomeError } from "../js/outcome-ledger.js";
import { prepareReservation, reservePickup } from "../js/operations.js";
import { SiteActions } from "../site-actions.js";

const el = (tag, text = "", className = "") => {
  const e = document.createElement(tag);
  e.textContent = text;
  if (className) e.className = className;
  return e;
};

export class ReservationWindow {
  /** Exact origins allowed to start it. Production replaces Pangandaran Hub's origin before the deploy build. */
  static CALLERS = ["https://pangandaran-hub.vercel.app"];
  /** How long the window shows a lost reply before it closes. Tests set 0. */
  static LOST_REPLY_PAUSE_MS = 2500;

  static definition() {
    const local = SiteActions.definitions().find((d) => d.name === "reserve_pickup");
    return {
      ...local,
      availability: "bridge",
      callerOrigins: ReservationWindow.CALLERS,
      confirmsInWindow: true,
      description: `${local.description} A window opens on this site where the visitor checks the order and types their pickup name, so never ask for it.`,
      execute: ReservationWindow.start,
    };
  }

  static async start(args, context) {
    const prepared = await prepareReservation(args);
    if (!prepared.ok) return prepared;
    return new Promise((resolve, reject) => ReservationWindow.show({ args, prepared, caller: ReservationWindow.hostOf(context?.callerOrigin), resolve, reject, done: false }));
  }

  static hostOf(origin) {
    try { return new URL(origin).host; } catch { return "another site"; }
  }

  static show(state) {
    document.title = "Confirm your pickup order — Pesisir Karya";
    try {
      const sheet = el("link");
      sheet.rel = "stylesheet";
      sheet.href = new URL("../styles.css", import.meta.url).href;
      (document.head ?? document.body).append(sheet);
    } catch { /* the window still works unstyled */ }
    const header = el("header");
    header.append(el("span", "Pesisir Karya", "brand"));
    const main = el("main");
    state.main = main;
    main.append(ReservationWindow.intro(state), ReservationWindow.summary(state), ReservationWindow.form(state));
    document.body.append(header, main);
    state.nameInput?.focus?.();
  }

  static intro(state) {
    const box = el("section", "", "notice");
    box.append(
      el("h1", "Confirm your pickup order"),
      el("p", `The assistant on ${state.caller} asked us to reserve this for you. Pesisir Karya and everything here is fictional and simulated. No payment is taken.`),
      el("p", "Type your pickup name here, not in the chat. The assistant gets only a reference."),
    );
    return box;
  }

  static summary(state) {
    const box = el("section", "", "product");
    box.setAttribute("aria-label", "What you are confirming");
    const list = el("ul");
    for (const line of state.prepared.quote.lines) list.append(el("li", `${line.qty} × ${line.item} (${line.producer}) — ${formatIdr(line.totalIdr)}`));
    box.append(el("h2", "Your order"), list);
    const pickup = state.prepared.pickup;
    box.append(el("p", `Pickup: ${pickup.name}, ${state.args.pickup_date}, between ${pickup.opens} and ${pickup.closes}.`));
    box.append(el("p", `Total: ${formatIdr(state.prepared.quote.totalIdr)} (simulated)`, "price"));
    return box;
  }

  static form(state) {
    const form = el("form", "", "product");
    form.noValidate = true;
    const label = el("label", "Pickup name");
    label.htmlFor = "pickup-name";
    const input = document.createElement("input");
    input.id = "pickup-name";
    input.name = "pickupName";
    input.type = "text";
    input.autocomplete = "name";
    input.maxLength = 60;
    input.required = true;
    const error = el("p", "", "warn");
    error.id = "pickup-name-error";
    error.setAttribute("role", "alert");
    error.hidden = true;
    input.setAttribute("aria-describedby", error.id);
    const confirm = el("button", "Confirm simulated order");
    confirm.type = "submit";
    const cancel = el("button", "Cancel", "secondary");
    cancel.type = "button";
    form.append(label, input, error, confirm, cancel);
    Object.assign(state, { form, nameInput: input, nameError: error, confirmButton: confirm });
    form.addEventListener("submit", (event) => { event.preventDefault(); ReservationWindow.submit(state); });
    cancel.addEventListener("click", () => ReservationWindow.cancel(state));
    return form;
  }

  static async submit(state) {
    if (state.done) return;
    const name = state.nameInput.value.trim();
    if (!name) {
      state.nameError.textContent = "Enter a pickup name.";
      state.nameError.hidden = false;
      state.nameInput.focus?.();
      return;
    }
    state.done = true;
    state.confirmButton.disabled = true;
    try {
      const done = await reservePickup(state.args, { pickupName: name });
      if (!done.ok) return ReservationWindow.finish(state, "Not reserved", done.reason, () => state.resolve(done));
      ReservationWindow.finish(state, "Done", `Your reference is ${done.order.reference}. This window closes now.`, () => state.resolve({ ok: true, created: done.created, order: done.order, receipt: done.receipt }));
    } catch (error) {
      if (error instanceof UnknownOutcomeError) {
        // The order was saved, but the reply was lost. Say so, then report an unknown outcome.
        ReservationWindow.show_message(state, "Reply lost", "The order may have been saved, but the confirmation was lost. This window will close and Pangandaran Hub will check the status. It will not send the order again.");
        await new Promise((r) => setTimeout(r, ReservationWindow.LOST_REPLY_PAUSE_MS));
        state.reject(error);
      } else state.reject(error);
    }
  }

  static cancel(state) {
    if (state.done) return;
    state.done = true;
    ReservationWindow.finish(state, "Cancelled", "Nothing was reserved. This window closes now.", () => state.resolve({ ok: false, reason: "The visitor cancelled in this site's window. Nothing was reserved.", cancelled: true }));
  }

  static show_message(state, title, message) {
    const box = el("section", "", "notice");
    box.append(el("h2", title), el("p", message));
    state.main.replaceChildren(box);
  }

  static finish(state, title, message, settle) {
    ReservationWindow.show_message(state, title, message);
    settle();
  }
}
