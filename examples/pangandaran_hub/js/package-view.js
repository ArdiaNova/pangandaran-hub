// Renders the combined package, money flow and ledger. All text goes in with textContent.
import { formatIdr } from "./format.js";
import { appendInert, renderInert } from "./render.js";

const el = (tag, className, parent) => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  parent?.append(e);
  return e;
};
const row = (table, label, value, className = "") => {
  const tr = el("tr", className, table);
  appendInert(tr, "th", label);
  appendInert(tr, "td", value);
  return tr;
};
const scoreText = (score) => `Match ${score.total}/${score.maxTotal}`;

// Who maintains a business's records, in words a visitor reads (the data holds an id).
const MANAGERS = { pangandaran_hub: "Pangandaran Hub", business: "the business itself" };
export const managerLabel = (id) => MANAGERS[id] ?? String(id);
function sourceLine(parent, source) {
  appendInert(parent, "p", `${source.businessName} · ${source.dataStatus} data · managed by ${managerLabel(source.managedBy)}`, "source");
}

function scoreList(parent, score) {
  const list = el("ul", "score", parent);
  for (const [name, part] of Object.entries(score.breakdown)) appendInert(list, "li", `${name}: ${part.value}/${part.max}`);
  appendInert(list, "li", "commission used: no", "neutral");
}

function card(parent, title, source, score) {
  const c = el("article", "pkg-card", parent);
  appendInert(c, "h3", title);
  sourceLine(c, source);
  appendInert(c, "p", scoreText(score), "match");
  return c;
}

export function renderPackage(root, pack) {
  root.replaceChildren();
  if (!pack) return renderInert(root, "");
  root.hidden = false;
  const status = pack.complete ? "Complete simulated package" : pack.draft ? "Draft: not safety-checked" : "Partial package";
  appendInert(root, "h2", "Your package");
  appendInert(root, "p", status, `status ${pack.complete ? "ok" : "warn"}`);
  const grid = el("div", "pkg-grid", root);

  if (pack.stay) {
    const c = card(grid, "Where to stay", pack.stay.source, pack.stay.score);
    appendInert(c, "p", `${pack.stay.room.roomName} · ${pack.stay.room.nights} night(s) · ${pack.stay.room.roomQty} room(s)`);
    appendInert(c, "p", formatIdr(pack.stay.room.totalIdr), "price");
    scoreList(c, pack.stay.score);
  }
  if (pack.tour) {
    const c = card(grid, "Safe tour", pack.tour.source, pack.tour.score);
    const list = el("ol", "stops", c);
    for (const s of pack.tour.itinerary) appendInert(list, "li", `${s.start}–${s.end} ${s.spot ?? s.spotId}: ${s.activity ?? s.activityId}`);
    for (const swap of pack.tour.swaps) appendInert(c, "p", swap.text, "swap");
    if (!pack.tour.safetyChecked) appendInert(c, "p", "Not safety-checked.", "warn");
    appendInert(c, "p", formatIdr(pack.tour.estimate.totalIdr), "price");
    scoreList(c, pack.tour.score);
  }
  if (pack.gifts) {
    const c = card(grid, "Local gifts", pack.gifts.source, pack.gifts.score);
    const list = el("ul", "items", c);
    for (const i of pack.gifts.bundle.items) appendInert(list, "li", `${i.qty} × ${i.name} (${i.producer})`);
    const p = pack.gifts.bundle.pickup;
    if (p) appendInert(c, "p", `Pickup ${p.pickupName ?? p.pickupId}, ${p.start}–${p.end}, near ${p.nearSpotId}.`);
    appendInert(c, "p", formatIdr(pack.gifts.bundle.totalIdr), "price");
    appendInert(c, "p", pack.gifts.warning, "warn small");
    scoreList(c, pack.gifts.score);
  }
  for (const m of pack.missing) appendInert(grid, "p", `${m.businessName} — ${m.status}: ${m.reason}`, "missing");

  const money = el("section", "money", root);
  appendInert(money, "h3", "What you pay");
  const t = el("table", "", money);
  for (const l of pack.lines) row(t, l.label, formatIdr(l.totalIdr));
  row(t, "Pangandaran Hub coordination fee", formatIdr(pack.traveler.coordinationFeeIdr));
  row(t, "Total", formatIdr(pack.traveler.totalIdr), "total");
  row(t, pack.traveler.overBudgetIdr ? "Over budget by" : "Remaining of budget", formatIdr(pack.traveler.overBudgetIdr || pack.traveler.remainingIdr));

  const flow = el("section", "money", root);
  appendInert(flow, "h3", "Who receives what (simulated)");
  const f = el("table", "", flow);
  for (const c of pack.ardianovaRevenue.commissions) row(f, `${c.businessId}: gross ${formatIdr(c.grossIdr)}`, `commission ${c.ratePct}% = ${formatIdr(c.commissionIdr)} → net ${formatIdr(c.netToBusinessIdr)}`);
  row(f, "Pangandaran Hub earns", formatIdr(pack.ardianovaRevenue.totalIdr), "total");
  appendInert(flow, "p", pack.disclosure.text, "small");
  appendInert(flow, "p", `Commission used in ranking: ${pack.disclosure.rankingUsesCommission ? "yes" : "no"}.`, "neutral");
}

/** Ledger entries as a timeline of the statuses this page has seen. */
export function renderLedger(root, ledger, seen) {
  root.replaceChildren();
  const entries = [...ledger.entries.values()];
  if (!entries.length) return appendInert(root, "p", "No reservation has been started.", "small");
  for (const entry of entries) {
    const history = seen.get(entry.requestId) ?? [entry.status];
    const item = el("div", "ledger-entry", root);
    appendInert(item, "p", `Request ${entry.requestId}`, "small");
    const steps = el("ol", "timeline", item);
    for (const status of history) appendInert(steps, "li", status.replace("_", " "), `step ${status}`);
    appendInert(item, "p", entry.bookingRef ? `Reference ${entry.bookingRef}` : "No reference yet.");
    appendInert(item, "p", `Write attempts: ${entry.attemptCount}`, "small");
    if (history.includes("unknown")) {
      const text = entry.status === "reconciled"
        ? "The reply was lost after the order was saved. The write was not repeated; a status read found the existing order."
        : "The reply was lost, so the outcome is unknown. The write was not repeated, and no status read has found the order yet.";
      appendInert(item, "p", text, "notice");
    }
  }
}

/** The Money proof tab: every amount, who gets it, and that commission is not a ranking input. */
export function renderMoneyProof(root, pack) {
  root.replaceChildren();
  if (!pack) return appendInert(root, "p", "Run the demo to see every fee and commission.", "small");
  const t = el("table", "", root);
  for (const l of pack.lines) row(t, `Paid for ${l.label}`, formatIdr(l.totalIdr));
  row(t, "Pangandaran Hub coordination fee (paid by traveler)", formatIdr(pack.traveler.coordinationFeeIdr));
  row(t, "Traveler total", formatIdr(pack.traveler.totalIdr), "total");
  for (const c of pack.ardianovaRevenue.commissions) row(t, `${c.businessId} commission ${c.ratePct}% (taken from the business)`, `${formatIdr(c.commissionIdr)}; business keeps ${formatIdr(c.netToBusinessIdr)}`);
  row(t, "Pangandaran Hub earns in total", formatIdr(pack.ardianovaRevenue.totalIdr), "total");
  appendInert(root, "p", `Commission used in ranking: ${pack.disclosure.rankingUsesCommission ? "yes" : "no"}.`, "neutral");
  appendInert(root, "p", pack.disclosure.text, "small");
}
