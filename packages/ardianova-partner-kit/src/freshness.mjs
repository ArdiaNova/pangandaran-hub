/** Evaluates one record without mutating its declared provenance. */
export function freshnessOf(provenance, now = new Date()) {
  if (provenance.dataStatus === "synthetic") return { status: "synthetic", current: true, reason: "Synthetic demo fixture." };
  if (provenance.dataStatus === "stale") return { status: "stale", current: false, reason: "The owner marked this record stale." };
  if (provenance.validUntil && Date.parse(provenance.validUntil) < now.getTime()) {
    return { status: "stale", current: false, reason: `The record expired at ${provenance.validUntil}.` };
  }
  return { status: "live", current: true, reason: provenance.validUntil ? `Current until ${provenance.validUntil}.` : "Live record with no published expiry." };
}
