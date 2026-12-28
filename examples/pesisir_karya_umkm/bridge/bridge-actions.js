import { SiteActions } from "../site-actions.js";
import { ReservationWindow } from "./reservation-window.js";

const CALLERS = ["https://pangandaran-hub.vercel.app"];

// Reads are shared as they are. The reservation runs in this site's own confirmation window.
export function registerActions(actions) {
  for (const local of SiteActions.definitions()) {
    if (local.name === "reserve_pickup") actions.register(ReservationWindow.definition());
    else actions.register({ ...local, availability: "bridge", callerOrigins: CALLERS });
  }
}
