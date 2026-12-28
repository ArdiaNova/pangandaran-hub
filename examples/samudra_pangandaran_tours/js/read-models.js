// What the read actions return. Pure: the page's actions and the bridge's shared reads both call these.
import { formatIdr, formatUsd } from "./format.js";
import { estimatePrice } from "./pricing.js";
import { addDays, resolveReadings, SAFETY_NOTICE, localToday } from "./safety.js";
import { TOUR_BUDGET_MIN } from "./planner.js";
import { samudraSource } from "./provenance.js";

export function spotsResult(spots) {
  return {
    source: samudraSource("spots"),
    today: localToday(),
    timeZone: "WIB (UTC+7), 24-hour times",
    tourLengths: Object.fromEntries(Object.entries(TOUR_BUDGET_MIN).map(([k, v]) => [k, { maxSpanMinutesPerDay: v, days: k === "two-day" ? 2 : 1 }])),
    spots: spots.map((s) => ({
      id: s.id, name: s.name, area: s.area, bestTime: s.bestTime, description: s.description,
      opens: s.opens, closes: s.closes,
      activities: s.activities.map(({ id, name, type, durationMin }) => ({ id, name, type, durationMin })),
      travelMinutes: s.travelMinutes,
    })),
  };
}

export function conditionsResult(conditions, date, days = 1, today) {
  const wanted = Array.from({ length: days }, (_, i) => addDays(date, i));
  const readings = resolveReadings(conditions, today).filter((r) => wanted.includes(r.date));
  const covered = wanted.every((d) => readings.some((r) => r.date === d));
  return {
    source: samudraSource("conditions"),
    simulated: true,
    note: conditions.note,
    rules: conditions.rules,
    date,
    covered,
    readings: readings.map(({ relativeDay, ...r }) => r),
    notice: covered ? SAFETY_NOTICE : `No conditions are held for ${date}. Check local conditions. ${SAFETY_NOTICE}`,
  };
}

export function estimateResult(prices, args) {
  const estimate = estimatePrice({
    itinerary: args.itinerary,
    partySize: args.party_size,
    transport: args.transport ?? "none",
    budgetIdr: args.budget_idr,
    catalogue: prices,
  });
  return {
    source: samudraSource("prices"),
    ...estimate,
    lines: estimate.lines.map((l) => ({ ...l, unitText: formatIdr(l.unitIdr), totalText: formatIdr(l.totalIdr) })),
    totalText: formatIdr(estimate.totalIdr),
    totalUsdText: formatUsd(estimate.totalUsd),
    usdNote: `USD amounts are estimates at Rp ${prices.usdRate} per $1.`,
    overBudgetText: estimate.overBudgetIdr ? formatIdr(estimate.overBudgetIdr) : null,
  };
}
