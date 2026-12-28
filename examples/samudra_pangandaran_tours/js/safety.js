// Pure risk classification and swap functions. Page code decides risk, never the model.
import { parseTime } from "./format.js";

export const SAFETY_NOTICE =
  "Tide, weather and surf conditions are simulated demo data. Always follow local guides and lifeguards.";

const METRICS = [
  { metric: "tideLevelM", rule: "highTideLevelM", label: "tide level", unit: "m" },
  { metric: "surfHeightM", rule: "maxSurfHeightM", label: "surf height", unit: "m" },
  { metric: "rainChancePct", rule: "maxRainChancePct", label: "rain chance", unit: "%" },
  { metric: "windKmh", rule: "maxWindKmh", label: "wind speed", unit: "km/h" },
];

/**
 * A water activity is risky when any reading meets or exceeds its threshold.
 * Land activities are never risky.
 * Returns { risky, reasons: [{ metric, value, threshold }] }.
 */
export function classifyActivity(activity, reading, rules) {
  if (activity.type !== "water") return { risky: false, reasons: [] };
  const reasons = [];
  for (const { metric, rule } of METRICS) {
    if (reading[metric] >= rules[rule]) reasons.push({ metric, value: reading[metric], threshold: rules[rule] });
  }
  return { risky: reasons.length > 0, reasons };
}

export function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Adds whole days to a "YYYY-MM-DD" date. */
export function addDays(dateText, days) {
  const [y, m, d] = dateText.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Gives every reading a concrete `date`, resolving `relativeDay` against `today`. */
export function resolveReadings(conditions, today = localToday()) {
  return conditions.readings.map((r) => ({ ...r, date: r.date ?? addDays(today, r.relativeDay) }));
}

/** Finds the reading for a date whose slot covers the given minute of the day. */
export function findReading(readings, date, minute) {
  return readings.find((r) => {
    if (r.date !== date) return false;
    const [from, to] = r.slot.split("-").map(parseTime);
    return minute >= from && minute < to;
  });
}

function describe(reason) {
  const info = METRICS.find((m) => m.metric === reason.metric);
  return `${info.label} ${reason.value} ${info.unit} is at or above the ${reason.threshold} ${info.unit} limit`;
}

/**
 * Checks each stop against the conditions for its date and time slot.
 * Returns { status: "checked" | "unknown", itinerary, swaps, notice }.
 * `date` is the first day of the tour as "YYYY-MM-DD". `today` is only used to resolve `relativeDay`.
 */
export function applySafetyCheck({ itinerary, date, conditions, spots, today }) {
  const readings = resolveReadings(conditions, today);
  const activities = new Map(spots.flatMap((s) => s.activities.map((a) => [a.id, a])));
  const readingFor = (stop) => findReading(readings, addDays(date, (stop.day ?? 1) - 1), parseTime(stop.start));

  const missing = itinerary.filter((stop) => !readingFor(stop));
  if (missing.length) {
    return {
      status: "unknown",
      itinerary: itinerary.map((s) => ({ ...s })),
      swaps: [],
      notice: `Conditions are unknown for ${date}, so the itinerary is not safety-checked. Check local conditions before you go. ${SAFETY_NOTICE}`,
    };
  }

  const swaps = [];
  const revised = [];
  for (const stop of itinerary) {
    const activity = activities.get(stop.activityId);
    const { risky, reasons } = classifyActivity(activity, readingFor(stop), conditions.rules);
    if (!risky) {
      revised.push({ ...stop });
      continue;
    }
    const alternative = activities.get(activity.safeAlternativeId);
    const why = reasons.map(describe).join("; ");
    if (!alternative) {
      swaps.push({ from: stop.activityId, to: null, reasons, spotId: stop.spotId, day: stop.day, text: `Removed ${activity.name}: ${why}.` });
      continue;
    }
    const end = Math.min(parseTime(stop.end), parseTime(stop.start) + alternative.durationMin);
    revised.push({ ...stop, activityId: alternative.id, end: `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}` });
    swaps.push({
      from: stop.activityId, to: alternative.id, reasons, spotId: stop.spotId, day: stop.day,
      text: `Swapped ${activity.name} for ${alternative.name}: ${why}.`,
    });
  }
  return { status: "checked", itinerary: revised, swaps, notice: SAFETY_NOTICE };
}
