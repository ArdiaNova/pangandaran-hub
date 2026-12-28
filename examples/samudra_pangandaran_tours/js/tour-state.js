// The tour in progress: what each agent produced, so the next Site_Action can check it.
import { parseTime } from "./format.js";

export const SAFETY = { UNCHECKED: "unchecked", CHECKED: "checked", UNKNOWN: "unknown" };

/** A stable text for an itinerary, to tell whether two are the same. */
export function itineraryKey(itinerary) {
  return JSON.stringify((itinerary ?? []).map((s) => [s.spotId, s.activityId, s.start, s.end, s.day ?? 1]));
}

/**
 * Checks stops that came from a model against the catalogue.
 * Returns null when they are fine, otherwise a reason for the visitor.
 */
export function checkStops(stops, spots) {
  if (!Array.isArray(stops) || !stops.length) return "The itinerary has no stops.";
  const byId = new Map(spots.map((s) => [s.id, s]));
  for (const stop of stops) {
    const spot = byId.get(stop.spotId);
    if (!spot) return `Unknown spot "${stop.spotId}". Use ids from get_spots.`;
    if (!spot.activities.some((a) => a.id === stop.activityId)) return `Activity "${stop.activityId}" is not offered at ${spot.name}.`;
    for (const key of ["start", "end"]) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(stop[key] ?? "")) return `Stop ${key} must be a 24-hour HH:MM time.`;
    }
    if (parseTime(stop.start) >= parseTime(stop.end)) return "A stop must end after it starts.";
  }
  return null;
}

export class TourState {
  /** The one state the page and its Site_Actions share. */
  static shared = new TourState();

  constructor() {
    this.listeners = new Set();
    this.reset();
  }

  reset() {
    this.itinerary = [];
    this.date = null;
    this.partySize = null;
    this.tourLength = null;
    this.budgetIdr = null;
    this.safetyStatus = SAFETY.UNCHECKED;
    this.swaps = [];
    this.estimate = null;
    this.booking = null;
    this.notify();
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    for (const listener of this.listeners) listener(this);
  }

  /** A new plan replaces everything that depended on the old one. */
  setPlan({ itinerary, date, tourLength, partySize, budgetIdr }) {
    this.itinerary = itinerary;
    if (date !== undefined) this.date = date;
    if (tourLength !== undefined) this.tourLength = tourLength;
    if (partySize !== undefined) this.partySize = partySize;
    if (budgetIdr !== undefined) this.budgetIdr = budgetIdr;
    this.safetyStatus = SAFETY.UNCHECKED;
    this.swaps = [];
    this.estimate = null;
    this.booking = null;
    this.notify();
  }

  /** Records what the Safety_Agent returned. Only a "checked" result marks the itinerary as checked. */
  setSafety({ status, itinerary, swaps, date }) {
    this.itinerary = itinerary;
    this.date = date;
    this.safetyStatus = status;
    this.swaps = swaps;
    if (this.estimate && this.estimate.itineraryKey !== itineraryKey(itinerary)) this.estimate = null;
    this.booking = null;
    this.notify();
  }

  setEstimate(estimate, { partySize, budgetIdr }) {
    this.estimate = { ...estimate, itineraryKey: itineraryKey(this.itinerary) };
    this.partySize = partySize;
    if (budgetIdr !== undefined) this.budgetIdr = budgetIdr;
    this.notify();
  }

  setBooking(booking) {
    this.booking = booking;
    this.notify();
  }

  snapshot() {
    const { itinerary, date, partySize, tourLength, budgetIdr, safetyStatus, swaps, estimate, booking } = this;
    return JSON.parse(JSON.stringify({ itinerary, date, partySize, tourLength, budgetIdr, safetyStatus, swaps, estimate, booking }));
  }
}
