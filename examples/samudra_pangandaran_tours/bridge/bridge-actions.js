// The five stateless reads Samudra shares with Pangandaran Hub through its action bridge.
// This frame has no page and no TourState. It reuses the same pure planner, safety and
// pricing code as the local page. Booking confirmation is deliberately absent.
import { DataStore } from "../js/data-store.js";
import { planItinerary } from "../js/planner.js";
import { conditionsResult, estimateResult, spotsResult } from "../js/read-models.js";
import { samudraSource } from "../js/provenance.js";
import { applySafetyCheck } from "../js/safety.js";
import { checkStops } from "../js/tour-state.js";
import { SiteActions } from "../site-actions.js";

class BridgeActions {
  // Pangandaran Hub's fixed development origin. Production replaces this exact origin before build.
  static CALLERS = ["https://pangandaran-hub.vercel.app"];

  static registerActions(actions) {
    actions.register(BridgeActions.spotsAction());
    actions.register(BridgeActions.planAction());
    actions.register(BridgeActions.conditionsAction());
    actions.register(BridgeActions.safetyAction());
    actions.register(BridgeActions.estimateAction());
  }

  static definition(name, description, inputSchema, execute) {
    return {
      name,
      description,
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema,
      execute,
    };
  }

  static spotsAction() {
    return BridgeActions.definition(
      "get_spots",
      "Read Samudra's six synthetic Pangandaran spots: activities, durations, opening hours, best time and travel minutes. Changes nothing.",
      SiteActions.spotsAction().inputSchema,
      async () => spotsResult(await DataStore.spots()),
    );
  }

  /** Stateless peer variant of the page's planning action. */
  static planAction() {
    return BridgeActions.definition(
      "plan_itinerary",
      "Build a synthetic itinerary in Samudra page code with minimum travel, opening hours and tour-length limits. Changes no visitor state.",
      SiteActions.planAction().inputSchema,
      BridgeActions.plan,
    );
  }

  static async plan(args) {
    if (args.start_time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(args.start_time)) {
      return { ok: false, reason: "start_time must be a 24-hour HH:MM time.", field: "start_time" };
    }
    const spots = await DataStore.spots();
    const result = planItinerary({
      spots,
      tourLength: args.tour_length,
      date: args.date,
      startTime: args.start_time,
      wants: { sunrise: args.sunrise, sunset: args.sunset, water: args.water, nature: args.nature },
    });
    return {
      ok: true,
      source: samudraSource("itinerary"),
      tourLength: args.tour_length ?? "half-day",
      itinerary: SiteActions.named(result.itinerary, spots),
      assumptions: result.assumptions,
      unmet: result.unmet,
    };
  }

  static conditionsAction() {
    return BridgeActions.definition(
      "get_conditions",
      "Read Samudra's simulated tide, surf, rain and wind readings for a date, with safety limits. Changes nothing.",
      SiteActions.conditionsAction().inputSchema,
      async (args) => conditionsResult(await DataStore.conditions(), args.date, args.days ?? 1),
    );
  }

  /** Stateless peer variant of the page's safety action. */
  static safetyAction() {
    return BridgeActions.definition(
      "apply_safety_check",
      "Apply Samudra's deterministic simulated-condition safety rules and replace risky water activities. Changes no visitor state.",
      SiteActions.safetyAction().inputSchema,
      BridgeActions.safety,
    );
  }

  static async safety(args) {
    const spots = await DataStore.spots();
    const problem = checkStops(args.itinerary, spots);
    if (problem) return { ok: false, reason: problem, field: "itinerary" };
    const result = applySafetyCheck({
      itinerary: SiteActions.plainStops(args.itinerary),
      date: args.date,
      conditions: await DataStore.conditions(),
      spots,
    });
    return {
      ok: true,
      source: samudraSource("safety"),
      status: result.status,
      itinerary: SiteActions.named(result.itinerary, spots),
      swaps: result.swaps,
      notice: result.notice,
    };
  }

  /** Stateless peer variant of the page's pricing action. */
  static estimateAction() {
    return BridgeActions.definition(
      "estimate_price",
      "Price a revised itinerary with Samudra's synthetic catalogue in IDR and approximate USD. Changes nothing.",
      SiteActions.estimateAction().inputSchema,
      async (args) => {
        const problem = checkStops(args.itinerary, await DataStore.spots());
        if (problem) return { ok: false, reason: problem, field: "itinerary" };
        const itinerary = SiteActions.plainStops(args.itinerary);
        return { ok: true, ...estimateResult(await DataStore.prices(), { ...args, itinerary }) };
      },
    );
  }
}

export const registerActions = BridgeActions.registerActions;
