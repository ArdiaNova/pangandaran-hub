export function formatIdr(value) {
  const amount = Math.round(Number(value));
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError("Amount must be non-negative.");
  return `Rp ${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}
