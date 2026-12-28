// Pure price estimate. Page code does the arithmetic, never the model.
import { formatIdr } from "./format.js";

const line = (item, qty, unitIdr) => ({ item, qty, unitIdr, totalIdr: qty * unitIdr });

function buildLines({ itinerary, partySize, transport, catalogue }) {
  const lines = [];
  const days = new Set(itinerary.map((s) => s.day ?? 1)).size;
  const count = (ids) => itinerary.filter((s) => ids.includes(s.activityId)).length;

  const boat = catalogue.boatRental;
  const boatTrips = count(boat.activityIds);
  if (boatTrips > 0) lines.push(line(boat.label, boatTrips * Math.ceil(partySize / boat.capacity), boat.unitIdr));

  for (const ticket of catalogue.parkTickets) {
    const visits = count(ticket.activityIds);
    if (visits > 0) lines.push(line(ticket.label, visits * partySize, ticket.unitIdr));
  }

  if (days > 0) lines.push(line(catalogue.guideFee.label, days, catalogue.guideFee.unitIdr));

  const option = catalogue.transport.find((t) => t.id === transport) ?? catalogue.transport.find((t) => t.id === "none");
  const vehicles = option.capacity ? Math.ceil(partySize / option.capacity) : 1;
  lines.push(line(option.label, Math.max(days, 1) * vehicles, option.unitIdr));
  return lines;
}

function totals(lines, usdRate) {
  const totalIdr = lines.reduce((sum, l) => sum + l.totalIdr, 0);
  return { totalIdr, totalUsd: Math.round(totalIdr / usdRate) };
}

/**
 * Prices the itinerary as given, so a swapped activity is priced as its alternative.
 * Returns { lines, totalIdr, totalUsd, usdRate, label, overBudgetIdr, suggestion }.
 */
export function estimatePrice({ itinerary, partySize, transport = "none", budgetIdr, catalogue }) {
  if (!Number.isInteger(partySize) || partySize < 1) throw new RangeError("partySize must be a whole number of at least 1");
  const usdRate = catalogue.usdRate;
  const lines = buildLines({ itinerary, partySize, transport, catalogue });
  const { totalIdr, totalUsd } = totals(lines, usdRate);
  const overBudgetIdr = Number.isFinite(budgetIdr) && totalIdr > budgetIdr ? totalIdr - budgetIdr : 0;
  const estimate = { lines, totalIdr, totalUsd, usdRate, label: "approx.", overBudgetIdr, suggestion: null };
  if (overBudgetIdr > 0) estimate.suggestion = suggestCheaper({ itinerary, partySize, transport, budgetIdr, catalogue, current: estimate });
  return estimate;
}

function suggestCheaper({ itinerary, partySize, budgetIdr, catalogue, current }) {
  const cheaper = catalogue.transport
    .map((t) => ({ t, total: totals(buildLines({ itinerary, partySize, transport: t.id, catalogue }), catalogue.usdRate).totalIdr }))
    .filter((c) => c.total < current.totalIdr)
    .sort((a, b) => a.total - b.total)[0];
  if (cheaper) {
    const fits = cheaper.total <= budgetIdr;
    return fits
      ? `Choose ${cheaper.t.label} instead: the total drops to ${formatIdr(cheaper.total)}, within your budget.`
      : `Choose ${cheaper.t.label} instead: the total drops to ${formatIdr(cheaper.total)}, still ${formatIdr(cheaper.total - budgetIdr)} over your budget. Dropping a paid activity would help further.`;
  }
  const biggest = current.lines.filter((l) => l.item !== catalogue.guideFee.label).sort((a, b) => b.totalIdr - a.totalIdr)[0];
  return biggest && biggest.totalIdr > 0
    ? `Drop ${biggest.item} (saves ${formatIdr(biggest.totalIdr)}) or choose a shorter tour.`
    : "Choose a shorter tour to lower the guide fee.";
}
