// Pure formatting helpers for money, time and text.

/** Rupiah with dot thousands separators, for example "Rp 1.250.000". */
export function formatIdr(amount) {
  const n = Math.round(Number(amount));
  if (!Number.isFinite(n) || n < 0) throw new RangeError("formatIdr needs a non-negative number");
  return `Rp ${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

/** Approximate US dollars, for example "approx. $76". */
export function formatUsd(amount) {
  const n = Math.round(Number(amount));
  if (!Number.isFinite(n) || n < 0) throw new RangeError("formatUsd needs a non-negative number");
  return `approx. $${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

/** Minutes since midnight as 24-hour "HH:MM" (WIB, UTC+7). */
export function formatTimeWib(minutes) {
  const m = Math.round(Number(minutes));
  if (!Number.isFinite(m) || m < 0 || m >= 24 * 60) throw new RangeError("formatTimeWib needs 0 to 1439 minutes");
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Parses "HH:MM" to minutes since midnight. */
export function parseTime(text) {
  const match = /^(\d{2}):(\d{2})$/.exec(text);
  if (!match) throw new RangeError(`Bad time: ${text}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Escapes text for places that must not receive markup. Model output itself is set with textContent. */
export function escapeText(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
