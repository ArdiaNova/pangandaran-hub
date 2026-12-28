// Turns a peer's reply text into a typed outcome for composePackage. A peer ends its reply
// with `RESULT_JSON: {...}`; the model passes that text on unchanged. Nothing here trusts it.
export const MAX_PEER_JSON = 30000;

export function parsePeerResult(text) {
  if (typeof text !== "string" || !text.trim()) return { ok: false, reason: "The peer gave no structured result." };
  if (text.length > MAX_PEER_JSON) return { ok: false, reason: "The peer result is too large." };
  const body = text.includes("RESULT_JSON:") ? text.slice(text.lastIndexOf("RESULT_JSON:") + "RESULT_JSON:".length) : text;
  try {
    const value = JSON.parse(body.trim(), (key, v) => {
      if (key === "__proto__" || key === "constructor" || key === "prototype") throw new Error("unsafe key");
      return v;
    });
    if (!value || typeof value !== "object" || Array.isArray(value)) return { ok: false, reason: "The peer result is not an object." };
    return { ok: true, value };
  } catch {
    return { ok: false, reason: "The peer result is not valid JSON." };
  }
}

/** Builds { status, result | reason, origin } for one peer kind. */
export function outcomeFor(kind, text, status, reason, origins) {
  const origin = origins?.[kind] ?? null;
  if (status && status !== "ok") return { status, reason: reason ?? `The ${kind} peer gave no result.`, origin };
  if (text === undefined || text === null || text === "") return { status: "unavailable", reason: `No ${kind} result was supplied.`, origin };
  const parsed = parsePeerResult(text);
  return parsed.ok ? { status: "ok", result: parsed.value, origin } : { status: "invalid", reason: parsed.reason, origin };
}
