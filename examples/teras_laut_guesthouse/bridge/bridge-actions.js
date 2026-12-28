// Stateless reads shared only with Pangandaran Hub's exact development origin.
import { SiteActions } from "../site-actions.js";

const CALLERS = ["http://127.0.0.1:8090"];
export function registerActions(actions) {
  for (const local of SiteActions.definitions()) {
    actions.register({ ...local, availability: "bridge", callerOrigins: CALLERS });
  }
}
