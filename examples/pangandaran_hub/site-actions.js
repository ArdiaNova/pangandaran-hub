// Pangandaran Hub's own page actions. It owns packaging, ranking, fee disclosure and the caller-side
// Outcome Ledger. Business facts come only from peers; nothing here is shared on a bridge.
import { DataStore } from "./js/data-store.js";
import { formatIdr } from "./js/format.js";
import { composePackage, BUSINESS } from "./js/package.js";
import { outcomeFor } from "./js/peer-parse.js";
import { PeerReceipts } from "./js/peer-receipts.js";
import { giftRequest, stayRequest, tourRequest } from "./js/requests.js";
import { PEERS, peerNetworkUrl } from "./js/peers.js";
import { ConciergeState } from "./js/state.js";

const refuse = (reason, field) => ({ ok: false, reason, ...(field ? { field } : {}) });
const int = (description, max = 1000000000) => ({ type: "integer", minimum: 0, maximum: max, description });
const date = (description) => ({ type: "string", format: "date", description });
const json = (description) => ({ type: "string", maxLength: 30000, description });

async function sha256(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return `sha256:${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}
function randomToken(bytes = 12) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const nightsBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

export class SiteActions {
  static state = ConciergeState.shared;

  static definitions() {
    return [SiteActions.composeAction(), SiteActions.disclosureAction(), SiteActions.beginAction(), SiteActions.recordAction()];
  }

  static registerActions(actions) { for (const d of SiteActions.definitions()) actions.register(d); }

  static composeAction() {
    return {
      name: "compose_package", effect: "write",
      description: "Combine the stay, tour and gift results from peer businesses into one package in page code: visible match scores that never use commission, traveler total, coordination fee, simulated commissions and budget status. Pass each peer's RESULT_JSON text unchanged. Omit a result and list it in peer_status when the visitor declined or the peer was unavailable. Never calculate or rank yourself.",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["check_in", "check_out", "party_size", "package_budget_idr"],
        properties: {
          check_in: date("Check-in and tour date, YYYY-MM-DD."), check_out: date("Check-out date, YYYY-MM-DD."),
          party_size: { type: "integer", minimum: 1, maximum: 50, description: "People in the party." },
          package_budget_idr: int("Whole-package budget in IDR."), accommodation_budget_idr: int("Accommodation budget in IDR."),
          tour_budget_idr: int("Tour budget in IDR."), gift_budget_idr: int("Gift budget in IDR."),
          tour_length: { type: "string", enum: ["half-day", "full-day", "two-day"], description: "Tour length." },
          tour_preferences: { type: "array", maxItems: 4, items: { type: "string", enum: ["sunrise", "sunset", "water", "nature"] }, description: "Tour wishes." },
          accessibility_needs: { type: "array", maxItems: 8, items: { type: "string", maxLength: 120 }, description: "Functional needs." },
          stay_result_json: json("RESULT_JSON text returned by the guesthouse peer."),
          tour_result_json: json("RESULT_JSON text returned by the tour peer."),
          gifts_result_json: json("RESULT_JSON text returned by the gift peer."),
          peer_status: {
            type: "array", maxItems: 3, description: "Peers that gave no result.",
            items: { type: "object", additionalProperties: false, required: ["kind", "status"], properties: {
              kind: { type: "string", enum: ["stay", "tour", "gifts"], description: "Which peer." },
              status: { type: "string", enum: ["declined", "unavailable"], description: "Why there is no result." },
              reason: { type: "string", maxLength: 200, description: "Short reason." } } },
          },
        },
      },
      execute: SiteActions.compose,
    };
  }

  static async compose(args) {
    const nights = nightsBetween(args.check_in, args.check_out);
    if (nights < 1 || nights > 14) return refuse("The stay must be 1 to 14 nights.", "check_out");
    const economics = await DataStore.economics();
    const request = {
      checkIn: args.check_in, checkOut: args.check_out, nights, partySize: args.party_size, tourLength: args.tour_length ?? "full-day",
      packageBudgetIdr: args.package_budget_idr, accommodationBudgetIdr: args.accommodation_budget_idr ?? args.package_budget_idr,
      tourBudgetIdr: args.tour_budget_idr ?? args.package_budget_idr, giftBudgetIdr: args.gift_budget_idr ?? args.package_budget_idr,
      tourPreferences: args.tour_preferences ?? [], accessibilityNeeds: args.accessibility_needs ?? [],
    };
    const origins = { stay: null, tour: null, gifts: null };
    const status = Object.fromEntries((args.peer_status ?? []).map((p) => [p.kind, p]));
    // A business's own action results, received over its bridge, come first. The model's copy is
    // used only when this page saw none (as when another runner drives the actions).
    const outcome = (kind, text) => {
      const own = PeerReceipts.resultFor(kind, PEERS);
      return own ? { status: "ok", result: own, origin: PEERS[kind].origin } : outcomeFor(kind, text, status[kind]?.status, status[kind]?.reason, origins);
    };
    const outcomes = { stay: outcome("stay", args.stay_result_json), tour: outcome("tour", args.tour_result_json), gifts: outcome("gifts", args.gifts_result_json) };
    const pack = composePackage({ request, outcomes, economics });
    SiteActions.state.request = request;
    SiteActions.state.package = pack;
    SiteActions.state.notify();
    return { ok: true, ...pack, summary: SiteActions.summaryLines(pack) };
  }

  static summaryLines(p) {
    const lines = [];
    if (p.stay) lines.push(`Stay (${p.stay.source.businessName}): ${p.stay.room.roomName}, ${formatIdr(p.stay.room.totalIdr)}.`);
    if (p.tour) lines.push(`Tour (${p.tour.source.businessName}): ${formatIdr(p.tour.estimate.totalIdr)}, ${p.tour.swaps.length} safety swap(s)${p.tour.safetyChecked ? "" : ", NOT safety-checked"}.`);
    if (p.gifts) lines.push(`Gifts (${p.gifts.source.businessName}): ${formatIdr(p.gifts.bundle.totalIdr)}, pickup ${p.gifts.bundle.pickup?.start ?? "?"}.`);
    for (const m of p.missing) lines.push(`Missing: ${m.businessName} (${m.status}): ${m.reason}`);
    lines.push(`Traveler total ${formatIdr(p.traveler.totalIdr)} including a ${formatIdr(p.traveler.coordinationFeeIdr)} coordination fee. Budget ${formatIdr(p.traveler.budgetIdr)}; ${p.traveler.overBudgetIdr ? `over by ${formatIdr(p.traveler.overBudgetIdr)}` : `${formatIdr(p.traveler.remainingIdr)} remaining`}.`);
    return lines;
  }

  static disclosureAction() {
    return {
      name: "get_disclosure_report", effect: "read",
      description: "Read the current package's money flow and disclosures: what the traveler pays, what each business receives, what Pangandaran Hub earns, whether commission affected ranking, and the exact field names sent to each peer. Changes nothing.",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: SiteActions.disclosure,
    };
  }

  static disclosure() {
    const { package: p, request } = SiteActions.state;
    if (!p) return refuse("There is no package yet. Compose one first.");
    return {
      ok: true,
      traveler: p.traveler, ardianovaRevenue: p.ardianovaRevenue, businessAmounts: p.businessAmounts,
      scores: p.scores, rankingUsesCommission: p.disclosure.rankingUsesCommission, disclosure: p.disclosure.text,
      fieldsSentToPeers: {
        [BUSINESS.stay.id]: Object.keys(stayRequest(request)),
        [BUSINESS.tour.id]: Object.keys(tourRequest(request)),
        [BUSINESS.gifts.id]: Object.keys(giftRequest(request, [])),
      },
      peerLinks: Object.values(PEERS).map((peer) => ({ name: peer.name, site: `${peer.origin}/`, network: peerNetworkUrl(peer) })),
      neverSent: ["provider key", "name", "email", "phone", "other peers' receipts", "conversation history"],
      simulated: true,
    };
  }

  static beginAction() {
    return {
      name: "begin_reservation", effect: "write",
      description: "Start a simulated gift pickup reservation in Pangandaran Hub's Outcome Ledger. Returns the request id, idempotency key and the exact items, pickup and total to send to the gift peer. Call only when the visitor asks to reserve. Never call the peer's reservation twice with the same request id.",
      inputSchema: { type: "object", additionalProperties: false, properties: { simulate_lost_reply: { type: "boolean", description: "Demo only: ask the peer to lose its reply after committing." } } },
      execute: SiteActions.begin,
    };
  }

  static async begin(args) {
    const { package: p, request } = SiteActions.state;
    if (!p?.gifts?.bundle) return refuse("There is no gift bundle to reserve. Compose a package with a gift bundle first.");
    const requestId = `${args.simulate_lost_reply ? "demo-" : "req-"}${randomToken(6)}`;
    const idempotencyKey = randomToken(16);
    const bundle = p.gifts.bundle;
    SiteActions.state.ledger.propose({ requestId, idempotencyKeyHash: await sha256(idempotencyKey), action: "reserve_pickup", origin: BUSINESS.gifts.id, amountIdr: bundle.totalIdr });
    SiteActions.state.notify();
    return {
      ok: true, requestId, idempotencyKey, simulateLostReply: args.simulate_lost_reply === true,
      pickupDate: request.checkIn, pickupLocationId: bundle.pickup.pickupId, expectedTotalIdr: bundle.totalIdr,
      items: bundle.items.map((i) => ({ product_id: i.productId, qty: i.qty, expected_unit_idr: i.unitIdr })),
      note: "Send these exactly to the gift peer. The visitor confirms in the business's own window. If the outcome is unknown, never reserve again: read the status with the same request id.",
    };
  }

  static recordAction() {
    return {
      name: "record_reservation_outcome", effect: "write",
      description: "Record what the gift peer reported for a reservation in the Outcome Ledger: committed (with its reference), unknown (reply lost or timed out), declined, or reconciled (a status read found the existing reservation, with its reference). Illegal transitions are refused. Changes no business data.",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["request_id", "outcome"],
        properties: {
          request_id: { type: "string", minLength: 8, maxLength: 100, description: "Request id from begin_reservation." },
          outcome: { type: "string", enum: ["committed", "unknown", "declined", "reconciled"], description: "What happened." },
          reference: { type: "string", maxLength: 40, description: "The business's reference, required for committed and reconciled." },
          reason: { type: "string", maxLength: 200, description: "Short reason for unknown or declined." },
        },
      },
      execute: SiteActions.record,
    };
  }

  static record(args) {
    const { ledger } = SiteActions.state;
    const entry = ledger.get(args.request_id);
    if (!entry) return refuse(`Unknown request ${args.request_id}.`, "request_id");
    if (["committed", "reconciled"].includes(args.outcome) && !args.reference) return refuse(`A reference is required for ${args.outcome}.`, "reference");
    try {
      if (entry.status === "proposed" && ["committed", "unknown"].includes(args.outcome)) ledger.confirmed(args.request_id);
      const receipt = { reference: args.reference, status: args.outcome };
      const next = args.outcome === "committed" ? ledger.committed(args.request_id, receipt)
        : args.outcome === "unknown" ? ledger.unknown(args.request_id, args.reason ?? "The reply was lost; the outcome is unknown.")
        : args.outcome === "reconciled" ? ledger.reconciled(args.request_id, receipt)
        : ledger.declined(args.request_id, args.reason);
      SiteActions.state.notify();
      const { idempotencyKeyHash, ...publicEntry } = next;
      return { ok: true, entry: publicEntry };
    } catch (error) {
      return refuse(error.message);
    }
  }
}

export const registerActions = SiteActions.registerActions.bind(SiteActions);
