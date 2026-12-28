import { readFile } from "node:fs/promises";
import { ActionRegistry } from "../runtime/actions.js";
import { DataStore } from "../js/data-store.js";
import { registerActions, SiteActions } from "../site-actions.js";
import { ConciergeState } from "../js/state.js";

DataStore.loader = async (name) => JSON.parse(await readFile(new URL(`../data/${name}.json`, import.meta.url), "utf8"));
export const scope = { base: "http://127.0.0.1:8090", network: "pangandaran_hub" };

export async function page() {
  SiteActions.state = new ConciergeState();
  const registry = new ActionRegistry(), definitions = [];
  registerActions({ register: (d) => (definitions.push(d), registry.register(scope, d)) });
  return { registry, definitions, state: SiteActions.state };
}
export async function run(registry, name, args, confirm = async () => true) {
  const entry = registry.catalog(scope).find((e) => e.name === name);
  const receipts = await registry.execute(registry.prepare({ kind: "action", action: entry.ref, arguments: args }), confirm, `test-${name}`);
  return receipts && receipts[0];
}
export async function result(registry, name, args) {
  const r = await run(registry, name, args);
  if (r.status !== "succeeded") throw new Error(JSON.stringify(r));
  return r.result;
}
