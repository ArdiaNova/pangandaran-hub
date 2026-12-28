import { DataStore } from "./data-store.js";
import { formatIdr } from "./format.js";
import { terasSource } from "./provenance.js";
import { quoteStay } from "./stay.js";

export async function getRooms() {
  const [business, rooms] = await Promise.all([DataStore.business(), DataStore.rooms()]);
  return { ok: true, source: terasSource("rooms"), business, rooms };
}

export async function getAvailability(args) {
  const result = quoteStay({
    rooms: await DataStore.rooms(), checkIn: args.check_in, checkOut: args.check_out,
    partySize: args.party_size, accessibilityNeeds: args.accessibility_needs ?? [],
  });
  return {
    ok: true, source: terasSource("availability"),
    checkIn: result.checkIn, checkOut: result.checkOut, partySize: result.partySize,
    options: result.options.map(({ totalIdr, overBudgetIdr, ...option }) => ({ ...option, ...(totalIdr !== undefined ? { totalIdr, totalText: formatIdr(totalIdr) } : {}), ...(overBudgetIdr ? { overBudgetIdr } : {}) })),
    unmet: result.unmet,
  };
}

export async function getQuote(args) {
  const result = quoteStay({
    rooms: await DataStore.rooms(), checkIn: args.check_in, checkOut: args.check_out,
    partySize: args.party_size, accessibilityNeeds: args.accessibility_needs ?? [],
    budgetIdr: args.accommodation_budget_idr,
  });
  const recommended = result.recommended && {
    ...result.recommended,
    totalText: formatIdr(result.recommended.totalIdr),
    overBudgetText: result.recommended.overBudgetIdr ? formatIdr(result.recommended.overBudgetIdr) : null,
  };
  return { ok: true, source: terasSource("stay-quote"), ...result, recommended };
}
