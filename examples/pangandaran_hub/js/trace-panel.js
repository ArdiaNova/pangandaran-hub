// The Live Agent Trace panel. It only listens to the runtime's TraceBus.
import { renderInert } from "./render.js";

export const AGENT_LABELS = {
  travel_concierge: "Pangandaran Hub",
  package_composer: "Package Composer",
  transaction_coordinator: "Transaction Coordinator",
  stay_advisor: "Teras Laut · Stay",
  itinerary_agent: "Samudra · Itinerary",
  safety_agent: "Samudra · Safety Check",
  pricing_agent: "Samudra · Pricing",
  gift_advisor: "Pesisir Karya · Gifts",
  order_reconciler: "Pesisir Karya · Order",
  teras_laut_guesthouse: "Teras Laut Guesthouse",
  samudra_pangandaran_tours: "Samudra Tours",
  pesisir_karya_umkm: "Pesisir Karya",
};

const label = (agent) => AGENT_LABELS[agent] ?? agent;
const stripWebsite = (tool) => String(tool).replace(/^website_/, "");

/** Replaces the visitor's key, and anything shaped like a provider key, with a fixed word. */
export function redactKey(text, key) {
  let out = String(text ?? "");
  if (key) out = out.split(key).join("[key hidden]");
  return out.replace(/\bgsk_[A-Za-z0-9]{8,}/g, "[key hidden]").replace(/\bBearer\s+[A-Za-z0-9._-]{12,}/g, "Bearer [key hidden]");
}

function callerOf(entries, parentId) {
  let id = parentId;
  while (id) {
    const parent = entries.find((e) => e.id === id);
    if (!parent) return null;
    if (parent.kind === "agent") return parent.label;
    id = parent.parentId;
  }
  return null;
}

/**
 * Builds the list of trace entries from runtime events, one event at a time.
 * state is { entries }. Each entry is
 * { id, parentId, kind, label, agentRole, caller, status, durationMs, error }.
 * Entries stay in the order their start events arrived. An end event changes only the entry it names.
 * A new "run" clears the list. The key is never an input.
 */
export function reduceTrace(state, event) {
  const entries = state.entries;
  if (event.phase === "start" && event.kind === "run") return { entries: [] };
  if (event.phase === "start" && (event.kind === "agent" || event.kind === "tool")) {
    const isAgentCall = event.kind === "tool" && Object.hasOwn(AGENT_LABELS, event.tool);
    const entry = {
      id: event.id,
      parentId: event.parent ?? null,
      kind: event.kind === "agent" ? "agent" : isAgentCall ? "handoff" : "tool",
      label: event.kind === "agent" ? label(event.agent) : isAgentCall ? `Hand-off to ${label(event.tool)}` : stripWebsite(event.tool),
      agentRole: event.kind === "agent" ? event.agent : null,
      caller: callerOf(entries, event.parent) ?? (event.kind === "agent" ? "Visitor" : null),
      status: "running",
      durationMs: null,
      error: null,
    };
    return { entries: [...entries, entry] };
  }
  if (event.phase === "end" && event.kind === "model_call" && event.status === "error") {
    const entry = {
      id: event.id, parentId: event.parent ?? null, kind: "model_call", label: "Model request",
      agentRole: null, caller: callerOf(entries, event.parent), status: "failed",
      durationMs: event.durationMs ?? null, error: String(event.error ?? "The model request failed."),
    };
    return { entries: [...entries, entry] };
  }
  if (event.phase === "end" && entries.some((e) => e.id === event.id)) {
    return {
      entries: entries.map((e) => e.id !== event.id ? e : {
        ...e,
        status: event.status === "error" ? "failed" : "done",
        durationMs: event.durationMs ?? null,
        error: event.status === "error" ? String(event.error ?? "Failed.") : null,
      }),
    };
  }
  return state;
}

/** One line of text for an entry, with the key removed. */
export function describeEntry(entry, key = "") {
  const parts = [entry.label];
  if (entry.kind === "agent") parts.push(`called by ${entry.caller ?? "Visitor"}`);
  else if (entry.caller) parts.push(`in ${entry.caller}`);
  parts.push(entry.status === "running" ? "running" : entry.status === "failed" ? "failed" : "done");
  if (entry.durationMs !== null && entry.status !== "running") parts.push(`${Math.round(entry.durationMs)} ms`);
  if (entry.error) parts.push(`error: ${entry.error}`);
  return redactKey(parts.join(" · "), key);
}

/**
 * Builds the collapsible panel inside `root` and keeps it current.
 * `getKey` returns the saved key, so the panel can keep it out of what it shows.
 */
export function createTracePanel(traceBus, root, { getKey = () => "" } = {}) {
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.id = "trace-toggle";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "trace-body");
  renderInert(toggle, "Live Agent Trace");
  const body = document.createElement("div");
  body.id = "trace-body";
  body.hidden = true;
  const list = document.createElement("ol");
  list.setAttribute("aria-live", "polite");
  body.append(list);
  root.replaceChildren(toggle, body);

  let state = { entries: [] };
  const render = () => {
    const key = getKey();
    list.replaceChildren(...state.entries.map((entry) => {
      const item = document.createElement("li");
      item.setAttribute("data-status", entry.status);
      renderInert(item, describeEntry(entry, key));
      return item;
    }));
  };
  const setOpen = (open) => {
    body.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => setOpen(body.hidden));
  traceBus.addEventListener("event", (e) => {
    state = reduceTrace(state, e.detail);
    render();
  });
  return { toggle, body, list, getState: () => state, setOpen };
}
