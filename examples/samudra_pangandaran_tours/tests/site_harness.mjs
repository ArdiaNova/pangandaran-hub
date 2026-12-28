// Shared setup for the action tests: the real runtime registry, the real site actions, real data files.
import { readFile } from "node:fs/promises";
import { ActionRegistry } from "../runtime/actions.js";
import { registerActions as registerBridge } from "../bridge/bridge-actions.js";
import { DataStore } from "../js/data-store.js";
import { addDays, localToday } from "../js/safety.js";
import { TourState } from "../js/tour-state.js";
import { registerActions, SiteActions } from "../site-actions.js";

DataStore.loader = async (name) => JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"));

export class SiteHarness {
  static scope = { base: "http://localhost:8081", network: "samudra_pangandaran_tours" };
  static approve = async () => true;
  static decline = async () => false;

  /** A fresh state and a registry holding the page's actions. */
  static async page() {
    SiteActions.state = new TourState();
    const registry = new ActionRegistry();
    const definitions = [];
    await registerActions({ register: (d) => (definitions.push(d), registry.register(SiteHarness.scope, d)) });
    return { registry, definitions, state: SiteActions.state };
  }

  /** The actions the bridge frame would register. */
  static async bridge() {
    const registry = new ActionRegistry();
    const definitions = [];
    await registerBridge({ register: (d) => (definitions.push(d), registry.register(SiteHarness.scope, d)) });
    return { registry, definitions };
  }

  /** Runs one action the way the runtime does. Returns the receipt, or null when the visitor declines. */
  static async run(registry, name, args, confirm = SiteHarness.approve) {
    const entry = registry.catalog(SiteHarness.scope).find((e) => e.name === name);
    const plan = registry.prepare({ kind: "action", action: entry.ref, arguments: args });
    const receipts = await registry.execute(plan, confirm, `test-${name}`);
    return receipts && receipts[0];
  }

  /** The result of a call that must have succeeded. */
  static async result(registry, name, args) {
    const receipt = await SiteHarness.run(registry, name, args);
    if (receipt.status !== "succeeded") throw new Error(JSON.stringify(receipt));
    return receipt.result;
  }

  /** A date relative to the day the tests run, matching the dataset's relativeDay. */
  static dayFromToday(n) {
    return addDays(localToday(), n);
  }
}

SiteHarness.spots = () => DataStore.spots();
