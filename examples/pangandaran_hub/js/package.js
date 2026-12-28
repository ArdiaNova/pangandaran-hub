// Combines typed peer results into one package. All arithmetic, ranking and fee logic is
// page code: the model never calculates a price, a score or a commission.
import { calculateEconomics } from "./economics.js";
import { rankOptions } from "./ranking.js";

export const BUSINESS = {
  stay: { id: "teras-laut", name: "Teras Laut Guesthouse" },
  tour: { id: "samudra-tours", name: "Samudra Pangandaran Tours" },
  gifts: { id: "pesisir-karya", name: "Pesisir Karya UMKM Collective" },
};

/** A record is stale when its owner says so, or when its published validity has passed. */
export function isStale(provenance, now = new Date()) {
  if (!provenance) return { stale: true, reason: "The result carries no provenance." };
  if (provenance.dataStatus === "stale") return { stale: true, reason: "The owner marked this data stale." };
  if (provenance.validUntil && Date.parse(provenance.validUntil) < now.getTime()) return { stale: true, reason: `The data expired at ${provenance.validUntil}.` };
  return { stale: false, reason: null };
}

const isMoney = (v) => Number.isInteger(v) && v >= 0;
const fail = (status, reason) => ({ status, reason });

/** Validates one peer outcome. Returns { ok: true, value } or { ok: false, status, reason }. */
function accept(kind, outcome, now) {
  const business = BUSINESS[kind];
  if (!outcome) return { ok: false, ...fail("unavailable", `${business.name} was not contacted.`) };
  if (outcome.status !== "ok") return { ok: false, ...fail(outcome.status ?? "unavailable", outcome.reason ?? `${business.name} gave no result.`) };
  const result = outcome.result;
  if (!result || result.ok === false) return { ok: false, ...fail("refused", result?.reason ?? `${business.name} refused the request.`) };
  if (result.source?.businessId !== business.id) return { ok: false, ...fail("invalid", `The result is not from ${business.name}.`) };
  const freshness = isStale(result.source.provenance, now);
  if (freshness.stale) return { ok: false, ...fail("stale", `${business.name}: ${freshness.reason}`) };
  const problem = shapeProblem(kind, result);
  if (problem) return { ok: false, ...fail("invalid", `${business.name}: ${problem}`) };
  return { ok: true, value: result, origin: outcome.origin ?? null };
}

function shapeProblem(kind, r) {
  if (kind === "stay") {
    if (!r.recommended) return null; // no room is a valid, honest answer; handled as unmet
    return isMoney(r.recommended.totalIdr) && r.recommended.roomId ? null : "the room quote is malformed";
  }
  if (kind === "tour") {
    if (!Array.isArray(r.itinerary) || !r.itinerary.length) return "the itinerary is missing";
    if (!r.estimate || !isMoney(r.estimate.totalIdr)) return "the price estimate is missing or malformed";
    return null;
  }
  if (!r.bundle) return null;
  return isMoney(r.bundle.totalIdr) && Array.isArray(r.bundle.items) ? null : "the bundle is malformed";
}

function preferencesMet(wants, itinerary) {
  const has = (id) => itinerary.some((s) => s.activityId === id);
  const checks = {
    sunrise: () => has("timur-sunrise"), sunset: () => has("barat-sunset"),
    nature: () => itinerary.some((s) => s.spotId === "cagar-alam"), water: () => itinerary.some((s) => s.type === "water"),
  };
  const known = wants.filter((w) => checks[w]);
  return { matches: known.filter((w) => checks[w]()).length, total: known.length };
}

function stayOptions(result, request) {
  const needs = request.accessibilityNeeds ?? [];
  return result.options.filter((o) => o.available).map((o) => ({
    businessId: BUSINESS.stay.id, optionId: o.roomId, label: `${o.roomName}, ${o.nights} night(s)`, available: true, totalIdr: o.totalIdr,
    routeConvenience: 1, preferenceMatches: 1, preferenceTotal: 1, accessibilityMatches: needs.length, accessibilityTotal: needs.length,
    quote: o,
  }));
}

/**
 * Builds the combined package. `outcomes` is { stay, tour, gifts }, each
 * { status: "ok" | "declined" | "unavailable" | ..., result, reason, origin }.
 */
export function composePackage({ request, outcomes, economics, now = new Date() }) {
  const accepted = {}, missing = [];
  for (const kind of ["stay", "tour", "gifts"]) {
    const a = accept(kind, outcomes[kind], now);
    if (a.ok) accepted[kind] = a; else missing.push({ businessId: BUSINESS[kind].id, businessName: BUSINESS[kind].name, kind, status: a.status, reason: a.reason });
  }

  const sections = {}, lines = [], scores = {};
  const source = (kind, a) => ({ businessId: BUSINESS[kind].id, businessName: BUSINESS[kind].name, origin: a.origin, dataStatus: a.value.source.provenance.dataStatus, managedBy: a.value.source.provenance.managedBy, notice: a.value.source.notice });

  if (accepted.stay) {
    const ranked = rankOptions(stayOptions(accepted.stay.value, request), { budgetIdr: request.accommodationBudgetIdr, weights: economics.weights });
    const best = ranked[0];
    if (best) {
      sections.stay = { source: source("stay", accepted.stay), room: best.quote, score: best.score, alternatives: ranked.slice(1).map((o) => ({ roomId: o.optionId, totalIdr: o.totalIdr, total: o.score.total })) };
      lines.push({ businessId: BUSINESS.stay.id, label: best.label, totalIdr: best.totalIdr });
      scores.stay = best.score;
    } else missing.push({ businessId: BUSINESS.stay.id, businessName: BUSINESS.stay.name, kind: "stay", status: "unmet", reason: accepted.stay.value.unmet?.[0] ?? "No room matches every constraint." });
  }
  if (accepted.tour) {
    const t = accepted.tour.value, wants = request.tourPreferences ?? [], met = preferencesMet(wants, t.itinerary);
    const [ranked] = rankOptions([{ businessId: BUSINESS.tour.id, optionId: "tour", label: "Safety-checked tour", available: true, totalIdr: t.estimate.totalIdr, routeConvenience: 1, preferenceMatches: met.matches, preferenceTotal: met.total, accessibilityMatches: 0, accessibilityTotal: 0 }], { budgetIdr: request.tourBudgetIdr, weights: economics.weights });
    sections.tour = { source: source("tour", accepted.tour), itinerary: t.itinerary, swaps: t.swaps ?? [], estimate: t.estimate, safetyChecked: t.status === "checked", score: ranked.score, notice: t.notice };
    lines.push({ businessId: BUSINESS.tour.id, label: "Safety-checked tour", totalIdr: t.estimate.totalIdr });
    scores.tour = ranked.score;
  }
  if (accepted.gifts) {
    const g = accepted.gifts.value;
    if (g.bundle) {
      const [ranked] = rankOptions([{ businessId: BUSINESS.gifts.id, optionId: g.bundle.id ?? "bundle", label: "Local gift bundle", available: true, totalIdr: g.bundle.totalIdr, routeConvenience: g.bundle.pickup ? 1 : 0, preferenceMatches: 1, preferenceTotal: 1, accessibilityMatches: 0, accessibilityTotal: 0 }], { budgetIdr: request.giftBudgetIdr, weights: economics.weights });
      sections.gifts = { source: source("gifts", accepted.gifts), bundle: g.bundle, excluded: g.excluded ?? [], warning: g.warning, score: ranked.score };
      lines.push({ businessId: BUSINESS.gifts.id, label: "Local gift bundle", totalIdr: g.bundle.totalIdr });
      scores.gifts = ranked.score;
    } else missing.push({ businessId: BUSINESS.gifts.id, businessName: BUSINESS.gifts.name, kind: "gifts", status: "unmet", reason: g.unmet?.[0] ?? "No bundle meets every constraint." });
  }

  const money = calculateEconomics({ lines, coordinationFeeIdr: lines.length ? economics.coordinationFeeIdr : 0, commissions: economics.commissions });
  const budgetIdr = request.packageBudgetIdr;
  const overBudgetIdr = Math.max(0, money.travelerTotalIdr - budgetIdr);
  const reasons = [];
  if (sections.tour && !sections.tour.safetyChecked) reasons.push("The tour is not safety-checked.");
  return {
    complete: missing.length === 0 && reasons.length === 0,
    partial: missing.length > 0,
    draft: reasons.length > 0,
    draftReasons: reasons,
    missing, ...sections, lines,
    traveler: { subtotalIdr: money.travelerSubtotalIdr, coordinationFeeIdr: money.coordinationFeeIdr, totalIdr: money.travelerTotalIdr, budgetIdr, remainingIdr: Math.max(0, budgetIdr - money.travelerTotalIdr), overBudgetIdr },
    ardianovaRevenue: { coordinationFeeIdr: money.coordinationFeeIdr, commissions: money.commissions, commissionTotalIdr: money.commissionTotalIdr, totalIdr: money.ardianovaRevenueIdr },
    businessAmounts: { grossIdr: money.peerGrossIdr, netIdr: money.peerNetIdr, netSharePct: money.travelerTotalIdr ? Math.round((money.peerNetIdr / money.travelerTotalIdr) * 1000) / 10 : 0 },
    scores,
    disclosure: { rankingUsesCommission: false, simulated: true, text: "Recommendations are ranked only by availability, budget, route, preferences and accessibility. Commission is calculated after ranking and is never a ranking input. All amounts are simulated." },
  };
}
