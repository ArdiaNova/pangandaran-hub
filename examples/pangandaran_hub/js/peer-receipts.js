// Each business's own action results, recorded as this page's runtime receives them over that
// business's action bridge. The results come from the business's page code at its own origin,
// so the package is composed from them and no model has to copy data between agents.
// They still go through the same validation in composePackage as any other result.
const routeOf = (itinerary) => JSON.stringify((Array.isArray(itinerary) ? itinerary : []).map((s) => [s?.spotId ?? s?.spot_id, s?.activityId ?? s?.activity_id]));
export class PeerReceipts {
  static seen = new Map(); // origin -> Map(action name -> { args, result })
  static reset() { PeerReceipts.seen.clear(); }
  static record(origin, name, args, result) {
    if (!PeerReceipts.seen.has(origin)) PeerReceipts.seen.set(origin, new Map());
    PeerReceipts.seen.get(origin).set(name, { args, result });
  }
  static latest(origin, name) { return PeerReceipts.seen.get(origin)?.get(name) ?? null; }
  /** The result for one package section, built from that business's own receipts, or null. */
  static resultFor(kind, peers) {
    const origin = peers[kind]?.origin;
    if (kind === "stay") return PeerReceipts.latest(origin, "quote_stay")?.result ?? null;
    if (kind === "gifts") return PeerReceipts.latest(origin, "recommend_bundle")?.result ?? null;
    if (kind !== "tour") return null;
    const safety = PeerReceipts.latest(origin, "apply_safety_check")?.result;
    if (!safety) return null;
    if (safety.ok === false) return safety;
    const priced = PeerReceipts.latest(origin, "estimate_price");
    // Use a price only if it was computed for the safety-checked route.
    if (!priced?.result?.ok || routeOf(priced.args?.itinerary) !== routeOf(safety.itinerary)) return null;
    return { ok: true, source: safety.source, status: safety.status, itinerary: safety.itinerary, swaps: safety.swaps, estimate: priced.result, notice: safety.notice };
  }
  /** Records succeeded results of actions at the given origins, without changing what runs. */
  static watch(registry, origins) {
    const allowed = new Set(origins);
    const original = registry.execute.bind(registry);
    registry.execute = async (plan, confirm, invocationId) => {
      const receipts = await original(plan, confirm, invocationId);
      (plan ?? []).forEach(({ entry, args }, i) => {
        const receipt = receipts?.[i];
        let origin;
        try { origin = new URL(entry.base).origin; } catch { return; }
        if (receipt?.status === "succeeded" && allowed.has(origin)) PeerReceipts.record(origin, entry.name, args, receipt.result);
      });
      return receipts;
    };
    return { unwatch: () => { registry.execute = original; } };
  }
}
