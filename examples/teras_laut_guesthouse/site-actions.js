import { availabilitySchema, emptySchema, quoteSchema } from "./js/action-contracts.js";
import { getAvailability, getQuote, getRooms } from "./js/operations.js";

export class SiteActions {
  static SHARED_ON_BRIDGE = ["get_rooms", "check_availability", "quote_stay"];
  static definitions() {
    return [
      {
        name: "get_rooms", effect: "read",
        description: "Read Teras Laut's synthetic room types, capacities, amenities, accessibility facts, nightly IDR prices and provenance. Changes nothing.",
        inputSchema: emptySchema, execute: getRooms,
      },
      {
        name: "check_availability", effect: "read",
        description: "Check Teras Laut's synthetic room availability for dates, party size and functional accessibility needs. Changes nothing.",
        inputSchema: availabilitySchema, execute: getAvailability,
      },
      {
        name: "quote_stay", effect: "read",
        description: "Calculate Teras Laut's itemized synthetic stay quote in page code. Returns the lowest-priced matching room and budget overage. Changes nothing and makes no reservation.",
        inputSchema: quoteSchema, execute: getQuote,
      },
    ];
  }
  static registerActions(actions) { for (const definition of this.definitions()) actions.register(definition); }
}

export const registerActions = SiteActions.registerActions.bind(SiteActions);
