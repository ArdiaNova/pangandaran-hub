// The zero-API scripted model. It replaces LlmClient.prototype.chat only while Instant Demo is
// on. Each agent follows a finite state machine that picks the next tool call from the
// receipts already received. It never calculates a route, risk, price, score or commission:
// page code does, and the model only passes arguments and words.
import { DEMO_LABEL, DEMO_MODEL, DEMO_PROMPT, DEMO_RESERVE_PROMPT, isDemoPrompt, isDemoReservePrompt } from "./demo-script.js";
import { parsePeerResult } from "./peer-parse.js";
import { PEERS } from "./peers.js";
import { demoRequest, giftRequest, stayRequest, tourRequest } from "./requests.js";

const AGENTS = [
  ["travel_concierge", "You are the travel concierge"],
  ["package_composer", "You combine business results"],
  ["transaction_coordinator", "You make simulated reservations"],
  ["stay_advisor", "You are the stay advisor for Teras Laut"],
  ["itinerary_agent", "You are the itinerary and route planner"],
  ["safety_agent", "You check tour itineraries for water safety"],
  ["pricing_agent", "You price tours and make simulated bookings"],
  ["gift_advisor", "You are the gift advisor for Pesisir Karya"],
  ["order_reconciler", "You own Pesisir Karya's simulated pickup reservation"],
];

export function identifyAgent(system) {
  const text = typeof system === "string" ? system : "";
  return AGENTS.find(([, phrase]) => text.includes(phrase))?.[0] ?? null;
}

const asText = (content) => (typeof content === "string" ? content : JSON.stringify(content ?? ""));
const tool = (name, args) => ({ tool: name, arguments: args });
const text = (value) => ({ text: value });
const strip = (stops) => stops.map(({ spot, activity, type, ...stop }) => stop);

/** The latest user message, and every tool result after it, in order. */
function turn(messages) {
  const lastUser = messages.map((m) => m.role).lastIndexOf("user");
  const user = lastUser >= 0 ? asText(messages[lastUser].content) : "";
  const names = new Map();
  const calls = [];
  for (const m of messages.slice(lastUser + 1)) {
    if (m.role === "assistant") for (const c of m.tool_calls ?? []) names.set(c.id, c.function.name);
    if (m.role === "tool") calls.push({ name: m.name ?? names.get(m.tool_call_id), raw: asText(m.content) });
  }
  return { user, calls };
}

const find = (calls, name) => calls.find((c) => c.name === name);
const count = (calls, name) => calls.filter((c) => c.name === name).length;

/** What a tool message holds: an action receipt, or an agent or peer reply with text. */
function read(call) {
  if (!call) return null;
  let value;
  try { value = JSON.parse(call.raw); } catch { return { text: call.raw }; }
  if (value && typeof value === "object" && typeof value.text === "string") return { text: value.text };
  if (value && typeof value === "object" && "status" in value) return { status: value.status, result: value.result, error: value.error };
  return { text: call.raw };
}
const result = (call) => read(call)?.result ?? null;
const replyJson = (call) => { const r = read(call); return r?.text ? parsePeerResult(r.text) : { ok: false }; };
const json = (value) => JSON.stringify(value);
const withJson = (summary, value) => `${summary}\nRESULT_JSON: ${json(value)}`;
const parseUser = (user) => { try { const v = JSON.parse(user); return v && typeof v === "object" ? v : null; } catch { return null; } };

// ---- Pangandaran Hub ----------------------------------------------------------------------------

function travelConcierge({ user, calls }) {
  if (isDemoReservePrompt(user)) {
    if (!find(calls, "transaction_coordinator")) return tool("transaction_coordinator", { request: "Reserve the gift pickup. simulate_lost_reply=true" });
    return text(`${read(find(calls, "transaction_coordinator"))?.text ?? "No reservation result."}\n\n${DEMO_LABEL}.`);
  }
  if (!isDemoPrompt(user)) {
    return text(`Instant Demo answers one guided scenario only. To ask something else, open Settings and switch to Live AI mode with your own model key. (${DEMO_LABEL}.)`);
  }
  const req = demoRequest();
  if (!find(calls, PEERS.stay.network)) return tool(PEERS.stay.network, { request: json(stayRequest(req)) });
  if (!find(calls, PEERS.tour.network)) return tool(PEERS.tour.network, { request: json(tourRequest(req)) });
  const tourReply = replyJson(find(calls, PEERS.tour.network));
  if (!find(calls, PEERS.gifts.network)) {
    if (tourReply.ok && Array.isArray(tourReply.value.itinerary)) return tool(PEERS.gifts.network, { request: json(giftRequest(req, tourReply.value.itinerary)) });
  }
  if (!find(calls, "package_composer")) {
    const reply = (kind) => { const c = find(calls, PEERS[kind].network); const r = c && read(c)?.text; return r && parsePeerResult(r).ok ? r : undefined; };
    const status = ["stay", "tour", "gifts"].filter((k) => !reply(k)).map((kind) => ({ kind, status: find(calls, PEERS[kind].network) ? "declined" : "unavailable", reason: find(calls, PEERS[kind].network) ? "No result was returned; the visitor may have declined." : "It needs the tour itinerary first." }));
    const args = {
      check_in: req.checkIn, check_out: req.checkOut, party_size: req.partySize, package_budget_idr: req.packageBudgetIdr,
      accommodation_budget_idr: req.accommodationBudgetIdr, tour_budget_idr: req.tourBudgetIdr, gift_budget_idr: req.giftBudgetIdr,
      tour_length: req.tourLength, tour_preferences: req.tourPreferences, accessibility_needs: req.accessibilityNeeds,
      stay_result_json: reply("stay"), tour_result_json: reply("tour"), gifts_result_json: reply("gifts"), ...(status.length ? { peer_status: status } : {}),
    };
    return tool("package_composer", { request: json(args) });
  }
  const composed = read(find(calls, "package_composer"))?.text ?? "The package could not be composed.";
  return text(`## Your Pangandaran package\n\n${composed}\n\n_${DEMO_LABEL}. All businesses, prices and reservations are fictional and simulated._`);
}

function packageComposer({ user, calls }) {
  const args = parseUser(user);
  if (!args) return text("The request did not hold the package fields.");
  if (!find(calls, "website_compose_package")) return tool("website_compose_package", args);
  if (!find(calls, "website_get_disclosure_report")) return tool("website_get_disclosure_report", {});
  const composed = result(find(calls, "website_compose_package")), report = result(find(calls, "website_get_disclosure_report"));
  if (!composed?.ok) return text(`Refused: ${composed?.reason ?? "the package could not be composed"}.`);
  const lines = [...composed.summary];
  if (report?.ok) {
    lines.push(`Ranking used commission: ${report.rankingUsesCommission ? "yes" : "no"}.`);
    lines.push(`Pangandaran Hub earns ${report.ardianovaRevenue.totalIdr} IDR (simulated): fee ${report.ardianovaRevenue.coordinationFeeIdr} plus commissions ${report.ardianovaRevenue.commissionTotalIdr}.`);
    lines.push(`Fields sent to peers: ${Object.entries(report.fieldsSentToPeers).map(([id, f]) => `${id} (${f.join(", ")})`).join("; ")}.`);
  }
  return text(lines.map((l) => `- ${l}`).join("\n"));
}

function transactionCoordinator({ user, calls }) {
  const simulate = /simulate_lost_reply=true/.test(user);
  if (!find(calls, "website_begin_reservation")) return tool("website_begin_reservation", { simulate_lost_reply: simulate });
  const begin = result(find(calls, "website_begin_reservation"));
  if (!begin?.ok) return text(`Refused: ${begin?.reason ?? "no reservation could be started"}.`);
  const peer = PEERS.gifts.network;
  if (!find(calls, peer)) {
    return tool(peer, { request: json({
      action: "reserve", request_id: begin.requestId, idempotency_key: begin.idempotencyKey, bundle_id: "route-bundle", items: begin.items,
      pickup_location_id: begin.pickupLocationId, pickup_date: begin.pickupDate, expected_total_idr: begin.expectedTotalIdr, simulate_timeout_after_commit: begin.simulateLostReply,
    }) });
  }
  const reply = replyJson(find(calls, peer));
  const records = calls.filter((c) => c.name === "website_record_reservation_outcome");
  const record = (outcome, extra = {}) => tool("website_record_reservation_outcome", { request_id: begin.requestId, outcome, ...extra });
  if (!reply.ok) return records.length ? text("The visitor declined; nothing was reserved. No payment was taken.") : record("declined", { reason: "No reservation result; the visitor may have declined." });
  const v = reply.value;
  if (v.status === "declined" || v.status === "refused") return records.length ? text(`Nothing was reserved: ${v.reason ?? v.status}.`) : record("declined", { reason: v.reason ?? "The business declined." });
  if (v.wasUnknown) {
    if (records.length === 0) return record("unknown", { reason: "The reply was lost after the order may have been saved." });
    if (records.length === 1) {
      // Only a status read that found the order can reconcile it. Otherwise the outcome stays unknown.
      if (v.status === "reconciled" && v.reference) return record("reconciled", { reference: v.reference });
      return text("The outcome is still unknown: no order was found by its request id. Nothing was sent again. Check with Pesisir Karya before trying again. No payment was taken.");
    }
  } else if (records.length === 0) return record("committed", { reference: v.reference });
  const last = result(records.at(-1));
  return text(`Reservation ${last?.entry?.status ?? v.status}: reference ${v.reference ?? "none"}. The write was sent once${v.wasUnknown ? "; its lost reply was resolved by a status read, never by a second write" : ""}. No payment was taken.`);
}

// ---- Teras Laut ---------------------------------------------------------------------------

function stayAdvisor({ user, calls }) {
  const r = parseUser(user);
  if (!r) return text("The request did not hold stay fields.");
  if (!find(calls, "website_get_rooms")) return tool("website_get_rooms", {});
  if (!find(calls, "website_check_availability")) return tool("website_check_availability", { check_in: r.check_in, check_out: r.check_out, party_size: r.party_size, accessibility_needs: r.accessibility_needs ?? [] });
  if (!find(calls, "website_quote_stay")) return tool("website_quote_stay", r);
  const quote = result(find(calls, "website_quote_stay"));
  if (!quote?.ok) return text(`Refused: ${quote?.reason ?? "no quote"}.`);
  return text(withJson(quote.recommended ? `Recommended ${quote.recommended.roomName}: ${quote.recommended.totalText}. Simulated.` : `No room matches. ${quote.unmet?.[0] ?? ""}`, quote));
}

// ---- Samudra Tours ------------------------------------------------------------------------

function itineraryAgent({ user, calls }) {
  const r = parseUser(user);
  if (!r) return text("The request did not hold tour fields.");
  if (!find(calls, "website_get_spots")) return tool("website_get_spots", {});
  if (!find(calls, "website_plan_itinerary")) return tool("website_plan_itinerary", { tour_length: r.tour_length, date: r.date, party_size: r.party_size, budget_idr: r.budget_idr, sunrise: r.sunrise, sunset: r.sunset, water: r.water, nature: r.nature });
  const plan = result(find(calls, "website_plan_itinerary"));
  if (!plan?.ok || !plan.itinerary?.length) return text(withJson("No itinerary fits.", { ok: false, reason: plan?.unmet?.[0] ?? plan?.reason ?? "No itinerary fits." }));
  if (!find(calls, "safety_agent")) return tool("safety_agent", { itinerary: strip(plan.itinerary), date: r.date, party_size: r.party_size, tour_length: r.tour_length, budget_idr: r.budget_idr });
  const safety = parsePeerResult(read(find(calls, "safety_agent"))?.text);
  if (!safety.ok) return text(withJson("The safety check gave no result.", { ok: false, reason: "The safety check gave no result." }));
  const checked = safety.value;
  if (!find(calls, "pricing_agent")) return tool("pricing_agent", { itinerary: strip(checked.itinerary), party_size: r.party_size, transport: "none", budget_idr: r.budget_idr });
  const price = parsePeerResult(read(find(calls, "pricing_agent"))?.text);
  const estimate = price.ok ? price.value.estimate : null;
  if (!estimate?.ok) return text(withJson("The price estimate failed.", { ok: false, reason: "The price estimate failed." }));
  const out = { ok: true, source: checked.source, status: checked.status, itinerary: checked.itinerary, swaps: checked.swaps, estimate, notice: checked.notice };
  return text(withJson(`Tour ready: ${estimate.totalText}; ${checked.swaps.length} safety swap(s). Conditions are simulated.`, out));
}

function safetyAgent({ user, calls }) {
  const r = parseUser(user);
  if (!r) return text("The request did not hold an itinerary.");
  if (!find(calls, "website_get_conditions")) return tool("website_get_conditions", { date: r.date });
  if (!find(calls, "website_apply_safety_check")) return tool("website_apply_safety_check", { itinerary: r.itinerary, date: r.date });
  return text(json(result(find(calls, "website_apply_safety_check"))));
}

function pricingAgent({ user, calls }) {
  const r = parseUser(user);
  if (!r) return text("The request did not hold an itinerary.");
  if (!find(calls, "website_estimate_price")) return tool("website_estimate_price", { itinerary: r.itinerary, party_size: r.party_size, ...(r.transport ? { transport: r.transport } : {}), ...(r.budget_idr !== undefined ? { budget_idr: r.budget_idr } : {}) });
  return text(json({ estimate: result(find(calls, "website_estimate_price")) }));
}

// ---- Pesisir Karya ------------------------------------------------------------------------

function giftAdvisor({ user, calls }) {
  const r = parseUser(user);
  if (!r) return text("The request did not hold gift fields.");
  if (r.action) {
    if (!find(calls, "order_reconciler")) return tool("order_reconciler", { request: user });
    return text(read(find(calls, "order_reconciler"))?.text ?? "No reservation result.");
  }
  if (!find(calls, "website_get_products")) return tool("website_get_products", {});
  if (!find(calls, "website_recommend_bundle")) return tool("website_recommend_bundle", r);
  const rec = result(find(calls, "website_recommend_bundle"));
  if (!rec?.ok) return text(`Refused: ${rec?.reason ?? "no recommendation"}.`);
  if (rec.bundle && !find(calls, "website_quote_bundle")) return tool("website_quote_bundle", { items: rec.bundle.items.map((i) => ({ product_id: i.productId, qty: i.qty })), pickup_location_id: rec.bundle.pickup.pickupId });
  return text(withJson(rec.bundle ? `Bundle ${rec.bundle.totalText} with pickup ${rec.bundle.pickup.start}. Ingredient lists are synthetic; absence is not proof of safety.` : `No bundle fits. ${rec.unmet?.[0] ?? ""}`, rec));
}

function orderReconciler({ user, calls }) {
  const r = parseUser(user);
  if (!r) return text("The request did not hold reservation fields.");
  if (r.action === "status") {
    if (!find(calls, "website_get_order_status")) return tool("website_get_order_status", { request_id: r.request_id });
    const s = result(find(calls, "website_get_order_status"));
    return text(withJson(s?.found ? `Found ${s.order.reference}.` : "Not found.", { status: s?.found ? "reconciled" : "unknown", reference: s?.order?.reference ?? null, requestId: r.request_id }));
  }
  if (!find(calls, "website_quote_bundle")) return tool("website_quote_bundle", { items: r.items.map(({ product_id, qty }) => ({ product_id, qty })), pickup_location_id: r.pickup_location_id });
  if (!find(calls, "website_reserve_pickup")) {
    return tool("website_reserve_pickup", { request_id: r.request_id, idempotency_key: r.idempotency_key, bundle_id: r.bundle_id, items: r.items, pickup_location_id: r.pickup_location_id, pickup_date: r.pickup_date, expected_total_idr: r.expected_total_idr, simulate_timeout_after_commit: r.simulate_timeout_after_commit === true });
  }
  const reserve = read(find(calls, "website_reserve_pickup"));
  if (reserve.status === "cancelled") return text(withJson("The visitor declined.", { status: "declined", requestId: r.request_id }));
  if (reserve.status === "unknown") {
    if (count(calls, "website_reserve_pickup") > 1) return text("Refusing to repeat the reservation.");
    if (!find(calls, "website_get_order_status")) return tool("website_get_order_status", { request_id: r.request_id });
    const s = result(find(calls, "website_get_order_status"));
    return text(withJson(s?.found ? `The reply was lost, but status shows ${s.order.reference}.` : "The outcome is still unknown.", { status: s?.found ? "reconciled" : "unknown", wasUnknown: true, reference: s?.order?.reference ?? null, requestId: r.request_id }));
  }
  if (reserve.result?.ok === false) return text(withJson(`Refused: ${reserve.result.reason}`, { status: "refused", reason: reserve.result.reason, requestId: r.request_id }));
  return text(withJson(`Reserved ${reserve.result.order.reference}.`, { status: "committed", reference: reserve.result.order.reference, requestId: r.request_id }));
}

const MACHINES = {
  travel_concierge: travelConcierge, package_composer: packageComposer, transaction_coordinator: transactionCoordinator,
  stay_advisor: stayAdvisor, itinerary_agent: itineraryAgent, safety_agent: safetyAgent, pricing_agent: pricingAgent,
  gift_advisor: giftAdvisor, order_reconciler: orderReconciler,
};

/** The next step for a request, or a plain refusal when the agent is not recognised. */
export function nextStep(messages, tools = []) {
  const agent = identifyAgent(messages.find((m) => m.role === "system")?.content);
  if (!agent) return text(`Instant Demo does not recognise this agent. ${DEMO_LABEL}.`);
  const step = MACHINES[agent](turn(messages));
  if (step.tool && tools.length && !tools.some((t) => (t.function?.name ?? t.name) === step.tool)) {
    return text(`Instant Demo could not use ${step.tool}: it is not offered to ${agent}. ${DEMO_LABEL}.`);
  }
  return step;
}

/** Replaces LlmClient.prototype.chat. `this` is the client, so spans reach the runtime's trace bus. */
export async function demoChat({ messages, tools, origin, parentSpan, onContentDelta, signal }) {
  signal?.throwIfAborted?.();
  const span = this.trace?.start("model_call", {
    parent: parentSpan, origin, model: DEMO_MODEL, mock: true, routerHost: "none (scripted local demo)", endpoint: "none",
    keySource: "none: scripted local demo", toolNames: (tools || []).map((t) => t.function?.name ?? t.name),
  });
  const step = nextStep(messages, tools);
  const content = step.tool ? "" : step.text;
  const toolCalls = step.tool ? [{ id: `demo-${Math.random().toString(36).slice(2, 10)}`, type: "function", function: { name: step.tool, arguments: JSON.stringify(step.arguments) } }] : [];
  if (content) onContentDelta?.(content);
  this.trace?.end(span, { finishReason: step.tool ? "tool_calls" : "stop", contentChars: content.length, toolCalls: toolCalls.map((c) => c.function.name), usage: null, mock: true, verifiedReal: false, respModel: DEMO_MODEL, routeKind: "local-script", label: DEMO_LABEL });
  return { content, toolCalls, finishReason: step.tool ? "tool_calls" : "stop", usage: null, model: DEMO_MODEL };
}

const originals = new WeakMap();
/** Turns Instant Demo on for every client built from this LlmClient class. Safe to call twice. */
export function enableDemoModel(LlmClient) {
  if (!originals.has(LlmClient)) originals.set(LlmClient, LlmClient.prototype.chat);
  LlmClient.prototype.chat = demoChat;
}
export function disableDemoModel(LlmClient) {
  if (originals.has(LlmClient)) { LlmClient.prototype.chat = originals.get(LlmClient); originals.delete(LlmClient); }
}
export const isDemoModelOn = (LlmClient) => originals.has(LlmClient);
export { DEMO_PROMPT, DEMO_RESERVE_PROMPT };
