// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this network, the bridge loads it in a hidden frame on this site's origin, which
// has no page and no TourState. Only reads are shared: spots, conditions and a price
// estimate. The booking is never shared.
import { DataStore } from "../js/data-store.js";
import { checkStops } from "../js/tour-state.js";
import { conditionsResult, estimateResult, spotsResult } from "../js/read-models.js";

class BridgeActions {
  /**
   * The sites allowed to call these reads, as exact origins with the port: the guesthouse
   * example and the pizza example. These reads return only what the public data files
   * show, but "*" would share them with every site on the web, so confirm with the
   * owner before widening this list.
   */
  static CALLERS = ["http://127.0.0.1:8080", "http://[::1]:8083"];

  static registerActions(actions) {
    actions.register(BridgeActions.spotsAction());
    actions.register(BridgeActions.conditionsAction());
    actions.register(BridgeActions.estimateAction());
  }

  static spotsAction() {
    return {
      name: "get_spots",
      description: "Read the six Pangandaran spots: activities (water or land), durations, opening hours, best time of day and travel minutes between spots. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: async () => spotsResult(await DataStore.spots()),
    };
  }

  static conditionsAction() {
    return {
      name: "get_conditions",
      description: "Read the simulated tide, surf, rain and wind readings for a date, with the safety limits. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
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

  /** The stateless variant: it prices what it is given and saves nothing. */
  static estimateAction() {
    const stop = {
      type: "object",
      additionalProperties: false,
      required: ["spotId", "activityId", "start", "end", "day"],
      properties: {
        spotId: { type: "string", maxLength: 40, description: "Spot id from get_spots." },
        activityId: { type: "string", maxLength: 40, description: "Activity id from get_spots." },
        start: { type: "string", maxLength: 5, description: "Start, 24-hour HH:MM in WIB." },
        end: { type: "string", maxLength: 5, description: "End, 24-hour HH:MM in WIB." },
        day: { type: "integer", minimum: 1, maximum: 2, description: "Tour day, 1 or 2." },
      },
    };
    return {
      name: "estimate_price",
      description: "Price an itinerary: boat rental, park tickets, guide fee and transport in IDR, with an approximate USD total. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["itinerary", "party_size"],
        properties: {
          itinerary: { type: "array", minItems: 1, maxItems: 12, items: stop, description: "The stops to price." },
          party_size: { type: "integer", minimum: 1, maximum: 50, description: "People in the party." },
          transport: { type: "string", enum: ["none", "scooter", "car"], description: "none, scooter or car. Default none." },
          budget_idr: { type: "integer", minimum: 0, maximum: 1000000000, description: "Budget in IDR, if given." },
        },
      },
      execute: async (args) => {
        const problem = checkStops(args.itinerary, await DataStore.spots());
        if (problem) return { ok: false, reason: problem, field: "itinerary" };
        return { ok: true, ...estimateResult(await DataStore.prices(), args) };
      },
    };
  }
}

export const registerActions = BridgeActions.registerActions;
