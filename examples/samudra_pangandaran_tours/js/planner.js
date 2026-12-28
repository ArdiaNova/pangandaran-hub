// Pure route and itinerary planning. No DOM, no network, no model.
import { formatTimeWib, parseTime } from "./format.js";

/** Longest span from first start to last end, per day, in minutes. */
export const TOUR_BUDGET_MIN = { "half-day": 300, "full-day": 780, "two-day": 780 };
const MAX_STOPS_PER_DAY = { "half-day": 3, "full-day": 5, "two-day": 4 };
const DEFAULT_PRIORITY = ["cagar-alam", "green-canyon", "batu-karas", "citumang", "pantai-timur", "pantai-barat"];
const WATER_PRIORITY = ["green-canyon", "batu-karas", "citumang", "pantai-timur"];
const SUNRISE_SPOT = "pantai-timur";
const SUNSET_SPOT = "pantai-barat";
const SUNRISE_ACTIVITY = "timur-sunrise";
const SUNSET_ACTIVITY = "barat-sunset";
const SUNRISE_START = "05:00";
const DEFAULT_START = "08:00";
const DEFAULT_SUNSET_ONLY_START = "13:30";

function toMinutes(value) {
  return typeof value === "number" ? value : parseTime(value);
}

/**
 * Times each stop of a fixed order. Waits for opening and earliest-start times.
 * Returns null when any stop would end after its spot closes.
 * `order` items are { id, opens, closes, travelMinutes } and ctx has startMin, durations, earliest.
 */
export function scheduleOrder(order, ctx) {
  const slots = [];
  let clock = ctx.startMin;
  let previous = null;
  for (const spot of order) {
    const travel = previous ? previous.travelMinutes[spot.id] : 0;
    const arrive = previous ? clock + travel : clock;
    const start = Math.max(arrive, parseTime(spot.opens), ctx.earliest?.[spot.id] ?? 0);
    const end = start + ctx.durations[spot.id];
    if (end > parseTime(spot.closes)) return null;
    slots.push({ id: spot.id, start, end, travel });
    clock = end;
    previous = spot;
  }
  return slots;
}

function permutations(items) {
  if (items.length <= 1) return [items];
  const out = [];
  items.forEach((item, i) => {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const tail of permutations(rest)) out.push([item, ...tail]);
  });
  return out;
}

/**
 * Orders spots for minimal total travel time among orders that fit opening hours.
 * constraints: { startMin, durations: {id: min}, earliest?: {id: min}, first?: id, last?: id }.
 * Returns the spots in order, or null when no order fits.
 */
export function orderSpots(spots, _travelMatrix, constraints) {
  let best = null;
  let bestTravel = Infinity;
  for (const order of permutations(spots)) {
    if (constraints.first && order.length && order[0].id !== constraints.first) continue;
    if (constraints.last && order.length && order[order.length - 1].id !== constraints.last) continue;
    const slots = scheduleOrder(order, constraints);
    if (!slots) continue;
    const travel = slots.reduce((sum, s) => sum + s.travel, 0);
    if (travel < bestTravel) {
      best = order;
      bestTravel = travel;
    }
  }
  return best;
}

function chooseActivity(spot, { sunrise, sunset, water }) {
  if (spot.id === SUNRISE_SPOT && sunrise) return spot.activities.find((a) => a.id === SUNRISE_ACTIVITY);
  if (spot.id === SUNSET_SPOT && sunset) return spot.activities.find((a) => a.id === SUNSET_ACTIVITY);
  const waterActivity = spot.activities.find((a) => a.type === "water");
  if (waterActivity && water !== false) return waterActivity;
  return spot.activities.find((a) => a.type === "land" && !a.startAfter) ?? spot.activities[0];
}

function candidateOrder(wants) {
  const list = [];
  if (wants.nature) list.push("cagar-alam");
  if (wants.water) list.push(...WATER_PRIORITY);
  list.push(...DEFAULT_PRIORITY);
  return [...new Set(list)];
}

function planDay({ day, spotsById, available, wants, startMin, budget, maxStops, withSunrise, withSunset, reserved, unmet }) {
  const chosen = [];
  const activities = {};
  const durations = {};
  const earliest = {};
  const required = [];
  if (withSunrise) required.push(SUNRISE_SPOT);
  if (withSunset) required.push(SUNSET_SPOT);
  const candidates = [...required, ...candidateOrder(wants).filter((id) => !required.includes(id) && !reserved.has(id))];
  // Pin sunrise first and sunset last only once those spots are in the day.
  const pins = (list) => ({
    first: withSunrise && list.some((s) => s.id === SUNRISE_SPOT) ? SUNRISE_SPOT : undefined,
    last: withSunset && list.some((s) => s.id === SUNSET_SPOT) ? SUNSET_SPOT : undefined,
  });

  for (const id of candidates) {
    if (!available.has(id) || chosen.length >= maxStops) continue;
    const spot = spotsById.get(id);
    const activity = chooseActivity(spot, { ...wants, sunrise: withSunrise, sunset: withSunset });
    const trial = [...chosen, spot];
    const trialDurations = { ...durations, [id]: activity.durationMin };
    const trialEarliest = { ...earliest };
    if (activity.startAfter) trialEarliest[id] = parseTime(activity.startAfter);
    const ctx = { startMin, durations: trialDurations, earliest: trialEarliest, ...pins(trial) };
    const order = orderSpots(trial, null, ctx);
    const slots = order && scheduleOrder(order, ctx);
    const fits = slots && slots[slots.length - 1].end - slots[0].start <= budget;
    if (!fits) {
      if (required.includes(id)) {
        unmet.push(`${id === SUNRISE_SPOT ? "Sunrise at Pantai Timur" : "Sunset at Pantai Barat"} does not fit this tour length.`);
      }
      continue;
    }
    chosen.push(spot);
    activities[id] = activity;
    durations[id] = activity.durationMin;
    if (trialEarliest[id] !== undefined) earliest[id] = trialEarliest[id];
    available.delete(id);
  }
  if (!chosen.length) return [];
  const ctx = { startMin, durations, earliest, ...pins(chosen) };
  const order = orderSpots(chosen, null, ctx);
  return scheduleOrder(order, ctx).map((slot) => ({
    spotId: slot.id,
    activityId: activities[slot.id].id,
    start: formatTimeWib(slot.start),
    end: formatTimeWib(slot.end),
    day,
  }));
}

/**
 * Builds an itinerary for one tour length.
 * Returns { itinerary: Stop[], assumptions: string[], unmet: string[] }.
 */
export function planItinerary({ spots, tourLength, date, wants = {}, startTime } = {}) {
  void date;
  const assumptions = [];
  const unmet = [];
  let length = tourLength;
  if (!TOUR_BUDGET_MIN[length]) {
    length = "half-day";
    assumptions.push("No tour length was given, so this is a half-day tour.");
  }
  const spotsById = new Map(spots.map((s) => [s.id, s]));
  const budget = TOUR_BUDGET_MIN[length];
  const days = length === "two-day" ? 2 : 1;
  const available = new Set(spotsById.keys());
  const wantsSunrise = Boolean(wants.sunrise) && spotsById.has(SUNRISE_SPOT);
  const wantsSunset = Boolean(wants.sunset) && spotsById.has(SUNSET_SPOT);

  let firstStart;
  if (wantsSunrise) {
    firstStart = parseTime(SUNRISE_START);
    if (startTime && toMinutes(startTime) !== firstStart) {
      assumptions.push(`The day starts at ${SUNRISE_START} WIB so that sunrise at Pantai Timur comes first.`);
    }
  } else if (startTime) {
    firstStart = toMinutes(startTime);
  } else if (wantsSunset && days === 1) {
    firstStart = parseTime(DEFAULT_SUNSET_ONLY_START);
    assumptions.push(`The day starts at ${DEFAULT_SUNSET_ONLY_START} WIB so that it ends with sunset.`);
  } else {
    firstStart = parseTime(DEFAULT_START);
    assumptions.push(`The day starts at ${DEFAULT_START} WIB.`);
  }

  const itinerary = [];
  for (let day = 1; day <= days; day += 1) {
    const startMin = day === 1 ? firstStart : parseTime(DEFAULT_START);
    itinerary.push(
      ...planDay({
        day, spotsById, available, wants, startMin, budget, maxStops: MAX_STOPS_PER_DAY[length],
        withSunrise: wantsSunrise && day === 1,
        withSunset: wantsSunset && day === days,
        // Keep the sunrise and sunset spots free for the days that need them.
        reserved: new Set([
          ...(wantsSunrise && day !== 1 ? [SUNRISE_SPOT] : []),
          ...(wantsSunset && day !== days ? [SUNSET_SPOT] : []),
        ]),
        unmet,
      }),
    );
  }
  if (!itinerary.length) unmet.push("No stops fit the request. Try a longer tour or a different start time.");
  return { itinerary, assumptions, unmet };
}
