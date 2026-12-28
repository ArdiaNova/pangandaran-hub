// The simulated booking: the page's own check, used by the action and by the confirmation dialog.
import { formatIdr, formatUsd } from "./format.js";
import { itineraryKey, SAFETY } from "./tour-state.js";

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** A reference such as "ABT-K7M2Q". */
export function makeReference(random = (n) => crypto.getRandomValues(new Uint8Array(n))) {
  const bytes = random(5);
  return `ABT-${Array.from(bytes, (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("")}`;
}

/**
 * Decides whether the current tour can be booked.
 * Returns { ok: false, reason } or { ok: true, summary: [[label, value]] } for the dialog.
 */
export function checkBooking(state, spots, expectedTotalIdr) {
  if (state.booking) return { ok: false, reason: `This tour is already booked as ${state.booking.ref}.` };
  if (!state.itinerary?.length) return { ok: false, reason: "There is no itinerary to book. Plan one first." };
  if (state.safetyStatus !== SAFETY.CHECKED) {
    return { ok: false, reason: "The itinerary has not been safety-checked. Run the safety check before you book." };
  }
  const estimate = state.estimate;
  if (!estimate || estimate.itineraryKey !== itineraryKey(state.itinerary)) {
    return { ok: false, reason: "There is no price estimate for the current itinerary. Get an estimate before you book." };
  }
  if (expectedTotalIdr !== undefined && expectedTotalIdr !== estimate.totalIdr) {
    return { ok: false, reason: `The estimate total is ${formatIdr(estimate.totalIdr)}, not ${formatIdr(expectedTotalIdr)}. Show the visitor the current total.` };
  }
  const names = new Map(spots.flatMap((s) => s.activities.map((a) => [`${s.id}/${a.id}`, `${s.name}: ${a.name}`])));
  const summary = [
    ["Date", state.date],
    ["Party size", String(state.partySize)],
    ...state.itinerary.map((s) => [`Day ${s.day ?? 1}, ${s.start} to ${s.end} WIB`, names.get(`${s.spotId}/${s.activityId}`) ?? s.activityId]),
    ["Safety swaps", state.swaps.length ? state.swaps.map((s) => s.text).join(" ") : "None"],
    ["Total", `${formatIdr(estimate.totalIdr)} (${formatUsd(estimate.totalUsd)} at Rp ${estimate.usdRate} per $1, an estimate)`],
    ["Payment", "No payment is taken. This booking is a simulation."],
  ];
  return { ok: true, summary };
}

/** Creates the Booking_Summary, or refuses and changes nothing. */
export function bookTour(state, spots, expectedTotalIdr, reference = makeReference) {
  const check = checkBooking(state, spots, expectedTotalIdr);
  if (!check.ok) return { ok: false, reason: check.reason };
  const booking = {
    ref: reference(),
    date: state.date,
    partySize: state.partySize,
    itinerary: state.itinerary.map((s) => ({ ...s })),
    swaps: state.swaps.map((s) => ({ ...s })),
    estimate: JSON.parse(JSON.stringify(state.estimate)),
    simulated: true,
    notice: "No payment was taken. This booking is a simulation.",
  };
  state.setBooking(booking);
  return { ok: true, booking };
}
