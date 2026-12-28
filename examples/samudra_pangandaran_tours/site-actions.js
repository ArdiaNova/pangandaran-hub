// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Page code decides the route, the risk and the price. The model only passes arguments
// and words the results. Operations return {ok: false, reason, field} when they refuse
// input, before changing anything, and throw only on unexpected failures.
import { bookTour } from "./js/booking.js";
import { DataStore } from "./js/data-store.js";
import { formatIdr } from "./js/format.js";
import { planItinerary } from "./js/planner.js";
import { conditionsResult, estimateResult, spotsResult } from "./js/read-models.js";
import { samudraSource } from "./js/provenance.js";
import { applySafetyCheck } from "./js/safety.js";
import { checkStops, itineraryKey, SAFETY, TourState } from "./js/tour-state.js";

const TRANSPORT_IDS = ["none", "scooter", "car"];
const refuse = (reason, field) => ({ ok: false, reason, ...(field ? { field } : {}) });

class SiteActions {
  /**
   * The actions another agent site may call through bridge/bridge-actions.js. Everything else
   * stays local to this page, and the booking is never shared.
   */
  static SHARED_ON_BRIDGE = ["get_spots", "plan_itinerary", "get_conditions", "apply_safety_check", "estimate_price"];

  /** The state the actions read and write. Tests may replace it. */
  static state = TourState.shared;

  static registerActions(actions) {
    for (const definition of [
      SiteActions.spotsAction(),
      SiteActions.planAction(),
      SiteActions.conditionsAction(),
      SiteActions.safetyAction(),
      SiteActions.estimateAction(),
      SiteActions.bookingAction(),
    ]) {
      actions.register(definition);
    }
  }

  static stopSchema() {
    return {
      type: "array",
      minItems: 1,
      maxItems: 12,
      description: "The stops, exactly as returned by website_plan_itinerary or website_apply_safety_check.",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["spotId", "activityId", "start", "end", "day"],
        properties: {
          spotId: { type: "string", maxLength: 40, description: "Spot id from website_get_spots." },
          activityId: { type: "string", maxLength: 40, description: "Activity id from website_get_spots." },
          start: { type: "string", maxLength: 5, description: "Start time, 24-hour HH:MM in WIB." },
          end: { type: "string", maxLength: 5, description: "End time, 24-hour HH:MM in WIB." },
          day: { type: "integer", minimum: 1, maximum: 2, description: "Tour day, 1 or 2." },
        },
      },
    };
  }

  static spotsAction() {
    return {
      name: "get_spots",
      description: "Read the six Pangandaran spots: activities (water or land), durations, opening hours, best time of day and travel minutes between spots, plus today's date and the tour lengths. Changes nothing. Call it before you propose any spot.",
      effect: "read",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: async () => spotsResult(await DataStore.spots()),
    };
  }

  static planAction() {
    return {
      name: "plan_itinerary",
      description: "Build an itinerary in page code: spots in the order with the least travel, inside opening hours and the tour length. Saves it as the current itinerary and clears any earlier safety check, estimate or booking. Returns the stops, the assumptions made and any constraint that could not be met. Leave tour_length out when the visitor gave none.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          tour_length: { type: "string", enum: ["half-day", "full-day", "two-day"], description: "Tour length from the visitor." },
          date: { type: "string", format: "date", description: "Tour date as YYYY-MM-DD, worked out from today in website_get_spots." },
          start_time: { type: "string", maxLength: 5, description: "Preferred start, 24-hour HH:MM in WIB, only if the visitor gave one." },
          sunrise: { type: "boolean", description: "True when the visitor wants sunrise." },
          sunset: { type: "boolean", description: "True when the visitor wants sunset." },
          water: { type: "boolean", description: "True for water activities, false to avoid them. Leave out if the visitor did not say." },
          nature: { type: "boolean", description: "True when the visitor wants a nature walk." },
          party_size: { type: "integer", minimum: 1, maximum: 50, description: "People in the party, from the visitor." },
          budget_idr: { type: "integer", minimum: 0, maximum: 1000000000, description: "Budget in IDR, from the visitor." },
        },
      },
      execute: SiteActions.plan,
    };
  }

  static async plan(args) {
    if (args.start_time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(args.start_time)) {
      return refuse("start_time must be a 24-hour HH:MM time.", "start_time");
    }
    const spots = await DataStore.spots();
    const { itinerary, assumptions, unmet } = planItinerary({
      spots,
      tourLength: args.tour_length,
      date: args.date,
      startTime: args.start_time,
      wants: { sunrise: args.sunrise, sunset: args.sunset, water: args.water, nature: args.nature },
    });
    const tourLength = args.tour_length ?? "half-day";
    if (itinerary.length) {
      SiteActions.state.setPlan({ itinerary, date: args.date, tourLength, partySize: args.party_size, budgetIdr: args.budget_idr });
    }
    return { ok: true, source: samudraSource("itinerary"), tourLength, itinerary: SiteActions.named(itinerary, spots), assumptions, unmet };
  }

  /** Adds readable names next to the ids, so the model need not guess them. */
  static named(itinerary, spots) {
    return itinerary.map((stop) => {
      const spot = spots.find((s) => s.id === stop.spotId);
      const activity = spot?.activities.find((a) => a.id === stop.activityId);
      return { ...stop, spot: spot?.name, activity: activity?.name, type: activity?.type };
    });
  }

  /** Reduces stops from the model to the fields the planner makes. */
  static plainStops(stops) {
    return stops.map(({ spotId, activityId, start, end, day }) => ({ spotId, activityId, start, end, day }));
  }

  static conditionsAction() {
    return {
      name: "get_conditions",
      description: "Read the simulated tide, surf, rain and wind readings for a date, with the safety limits. Returns covered false when the dataset has no reading for the date. Changes nothing. Whether an activity is risky is decided by website_apply_safety_check, not by you.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["date"],
        properties: {
          date: { type: "string", format: "date", description: "Date as YYYY-MM-DD." },
          days: { type: "integer", minimum: 1, maximum: 2, description: "Days to read from the date. Default 1." },
        },
      },
      execute: async (args) => conditionsResult(await DataStore.conditions(), args.date, args.days ?? 1),
    };
  }

  static safetyAction() {
    return {
      name: "apply_safety_check",
      description: "Check an itinerary against the simulated conditions for its date, in page code. Replaces each risky water activity with its land alternative and returns the revised itinerary, the swaps with the reading and limit behind each, and a notice. Status is unknown, and the itinerary is not marked checked, when the dataset has no reading for the date. Saves the result as the current itinerary.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["itinerary", "date"],
        properties: {
          itinerary: SiteActions.stopSchema(),
          date: { type: "string", format: "date", description: "Date of day 1 as YYYY-MM-DD." },
        },
      },
      execute: SiteActions.safety,
    };
  }

  static async safety(args) {
    const spots = await DataStore.spots();
    const problem = checkStops(args.itinerary, spots);
    if (problem) return refuse(problem, "itinerary");
    const result = applySafetyCheck({
      itinerary: SiteActions.plainStops(args.itinerary),
      date: args.date,
      conditions: await DataStore.conditions(),
      spots,
    });
    SiteActions.state.setSafety({ ...result, date: args.date });
    return { ok: true, source: samudraSource("safety"), status: result.status, itinerary: SiteActions.named(result.itinerary, spots), swaps: result.swaps, notice: result.notice };
  }

  static transportSchema() {
    return { type: "string", enum: TRANSPORT_IDS, description: "Transport: none, scooter (scooter rental) or car (car charter with driver). Default none." };
  }

  static estimateAction() {
    return {
      name: "estimate_price",
      description: "Price an itinerary in page code: boat rental, park tickets, guide fee and transport, each with quantity, unit price and total in IDR, plus an approximate USD total. Prices what you pass, so pass the revised itinerary from the safety check. Reports the amount over budget and a cheaper option when a budget is given. safetyChecked says whether that itinerary is the one the safety check approved. Saves the estimate when the itinerary is the current one.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["itinerary", "party_size"],
        properties: {
          itinerary: SiteActions.stopSchema(),
          party_size: { type: "integer", minimum: 1, maximum: 50, description: "People in the party, from the visitor." },
          transport: SiteActions.transportSchema(),
          budget_idr: { type: "integer", minimum: 0, maximum: 1000000000, description: "Budget in IDR, only if the visitor gave one." },
        },
      },
      execute: SiteActions.estimate,
    };
  }

  static async estimate(args) {
    const problem = checkStops(args.itinerary, await DataStore.spots());
    if (problem) return refuse(problem, "itinerary");
    const itinerary = SiteActions.plainStops(args.itinerary);
    const result = estimateResult(await DataStore.prices(), { ...args, itinerary });
    const state = SiteActions.state;
    const current = itineraryKey(itinerary) === itineraryKey(state.itinerary);
    if (current) state.setEstimate(result, { partySize: args.party_size, budgetIdr: args.budget_idr });
    return { ok: true, ...result, safetyChecked: current && state.safetyStatus === SAFETY.CHECKED };
  }

  static bookingAction() {
    return {
      name: "confirm_booking",
      description: "Create the simulated booking for the current itinerary and return its reference code. The browser asks the visitor to confirm first, showing the itinerary, swaps and total. Refuses unless the itinerary is safety-checked and priced. No payment is taken. Pass the total from the latest estimate as expected_total_idr.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expected_total_idr"],
        properties: {
          expected_total_idr: { type: "integer", minimum: 0, maximum: 1000000000, description: "The IDR total of the latest estimate, from website_estimate_price." },
        },
      },
      execute: SiteActions.book,
    };
  }

  static async book(args) {
    const result = bookTour(SiteActions.state, await DataStore.spots(), args.expected_total_idr);
    if (!result.ok) return result;
    return { ok: true, booking: result.booking, totalText: formatIdr(result.booking.estimate.totalIdr) };
  }
}


// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
export { SiteActions };
