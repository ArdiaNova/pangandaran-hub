export function formatIdr(value) {
  const amount = Math.round(Number(value));
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError("Amount must be a non-negative number.");
  return `Rp ${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}
