import { SiteActions } from "../site-actions.js";
import { ReservationWindow } from "./reservation-window.js";

const CALLERS = ["https://pangandaran-hub.vercel.app"];

// Reads are shared as they are. The reservation runs in this site's own confirmation window.
// The order status read also runs in this site's own window: orders are kept in this site's
// storage, and a frame embedded in another site gets separate, partitioned storage, so it
// could never find an order the confirmation window saved. The runtime opens a window only
// for actions that are not plain reads, and offers a partner only "bridge" actions, so this
// read is shared as a bridge "write" that confirms in its own window. It changes nothing.
export function registerActions(actions) {
  for (const local of SiteActions.definitions()) {
    if (local.name === "reserve_pickup") actions.register(ReservationWindow.definition());
    else if (local.name === "get_order_status") actions.register(statusInOwnWindow(local));
    else actions.register({ ...local, availability: "bridge", callerOrigins: CALLERS });
  }
}
export function statusInOwnWindow(local) {
  return {
    ...local,
    effect: "write",
    availability: "bridge",
    confirmsInWindow: true,
    callerOrigins: CALLERS,
    description: `${local.description} It runs in a window on this site that closes when the check is done. It only reads; nothing is written.`,
    execute: async (args, context) => {
      if (globalThis.document?.body) {
        document.title = "Checking your order — Pesisir Karya";
        const note = document.createElement("p");
        note.textContent = "Pesisir Karya is checking your simulated order. This window closes by itself.";
        document.body.append(note);
      }
      return local.execute(args, context);
    },
  };
}
