// A small stand-in for the runtime's agent loop, driving the real network files, the real
// agent instructions, the real action code of all four sites and the scripted model. It checks
// the model's state machines against real results. Browser consent, popups and the bridge
// transport are exercised by the browser tests in Task 14, not here.
import { readFile } from "node:fs/promises";
import { ActionRegistry } from "../runtime/actions.js";
import { TraceBus } from "../runtime/trace.js";
import { demoChat } from "../js/demo-model.js";
import { PEERS } from "../js/peers.js";
import { registerActions as registerArdianova, SiteActions as Ardianova } from "../site-actions.js";
import { DataStore as ArdianovaData } from "../js/data-store.js";
import { ConciergeState } from "../js/state.js";
import { registerActions as registerTeras } from "../../teras_laut_guesthouse/bridge/bridge-actions.js";
import { DataStore as TerasData } from "../../teras_laut_guesthouse/js/data-store.js";
import { registerActions as registerSamudra } from "../../samudra_pangandaran_tours/bridge/bridge-actions.js";
import { DataStore as SamudraData } from "../../samudra_pangandaran_tours/js/data-store.js";
// Pesisir is registered through its page actions: its confirmation window needs a browser and is
// covered by its own tests and by the real-browser run.
import { registerActions as registerPesisir } from "../../pesisir_karya_umkm/site-actions.js";
import { DataStore as PesisirData } from "../../pesisir_karya_umkm/js/data-store.js";
import { OrderService } from "../../pesisir_karya_umkm/js/order-service.js";
import { MemoryStorage, OrderStore } from "../../pesisir_karya_umkm/js/order-store.js";
import { setOrderService } from "../../pesisir_karya_umkm/js/operations.js";

const root = (dir) => (path) => new URL(`../../${dir}/${path}`, import.meta.url);
const load = async (dir, file) => JSON.parse(await readFile(root(dir)(file), "utf8"));
for (const [store, dir] of [[ArdianovaData, "pangandaran_hub"], [TerasData, "teras_laut_guesthouse"], [SamudraData, "samudra_pangandaran_tours"], [PesisirData, "pesisir_karya_umkm"]]) {
  store.loader = (name) => load(dir, `data/${name}.json`);
}

const SITES = {
  ardianova: { dir: "pangandaran_hub", network: "pangandaran_hub", base: "http://127.0.0.1:8090" },
  stay: { dir: "teras_laut_guesthouse", network: "teras_laut_guesthouse", base: PEERS.stay.origin },
  tour: { dir: "samudra_pangandaran_tours", network: "samudra_pangandaran_tours", base: PEERS.tour.origin },
  gifts: { dir: "pesisir_karya_umkm", network: "pesisir_karya_umkm", base: PEERS.gifts.origin },
};
const networks = Object.fromEntries(await Promise.all(Object.entries(SITES).map(async ([k, s]) => [k, await load(s.dir, `${s.network}.network.json`)])));

const specOf = (site, name) => networks[site].tools.find((t) => t.name === name && t.instructions);
const frontOf = (site) => networks[site].tools.find((t) => t.instructions).name;
const expand = (site, text) => text.replace(/\{(\w+)\}/g, (_, k) => networks[site].commondefs?.replacement_strings?.[k] ?? `{${k}}`);
const peerKindByTool = Object.fromEntries(Object.entries(PEERS).map(([kind, p]) => [p.network, kind]));
const argsToText = (args) => (Object.keys(args).length === 1 && typeof args.request === "string" ? args.request : JSON.stringify(args));

export async function createWorld({ declinePeers = [], resetState = true } = {}) {
  const trace = new TraceBus();
  const llm = { trace };
  const registries = {};
  const register = async (site, register) => {
    const registry = new ActionRegistry();
    register({ register: (d) => registry.register({ base: SITES[site].base, network: SITES[site].network }, d) });
    registries[site] = registry;
  };
  if (resetState) Ardianova.state = new ConciergeState();
  const orders = new OrderStore(new MemoryStorage());
  setOrderService(new OrderService({ store: orders }));
  await register("ardianova", registerArdianova);
  await register("stay", registerTeras);
  await register("tour", registerSamudra);
  await register("gifts", registerPesisir);

  const runs = [], peerRequests = [];
  async function execute(site, action, args) {
    const registry = registries[site];
    const entry = registry.catalog({ base: SITES[site].base, network: SITES[site].network }).find((e) => e.name === action);
    if (!entry) throw new Error(`Action ${action} is not registered on ${site}.`);
    const plan = registry.prepare({ kind: "action", action: entry.ref, arguments: args }); // real schema validation
    const receipts = await registry.execute(plan, async () => true, `world-${action}`);
    return receipts[0];
  }

  async function runAgent(site, name, userText) {
    runs.push(name);
    const spec = specOf(site, name);
    const tools = spec.tools.map((t) => ({ type: "function", function: { name: t.startsWith("http") ? t.split("/").at(-1) : t } }));
    const messages = [{ role: "system", content: expand(site, spec.instructions) }, { role: "user", content: userText }];
    for (let step = 0; step < 24; step += 1) {
      const out = await demoChat.call(llm, { messages, tools, origin: site, parentSpan: null });
      if (!out.toolCalls.length) return out.content;
      messages.push({ role: "assistant", content: null, tool_calls: out.toolCalls });
      for (const call of out.toolCalls) {
        const toolName = call.function.name;
        const args = JSON.parse(call.function.arguments);
        let content;
        if (toolName.startsWith("website_")) content = JSON.stringify(await execute(site, toolName.slice(8), args));
        else if (peerKindByTool[toolName]) {
          const kind = peerKindByTool[toolName];
          peerRequests.push({ kind, request: args.request });
          content = declinePeers.includes(kind) ? JSON.stringify({ text: "The user declined to contact this site." }) : JSON.stringify({ cruse: 1, text: await runAgent(kind, frontOf(kind), args.request) });
        } else content = JSON.stringify({ cruse: 1, text: await runAgent(site, toolName, argsToText(args)) });
        messages.push({ role: "tool", tool_call_id: call.id, name: toolName, content });
      }
    }
    throw new Error(`${name} did not finish.`);
  }

  return { runs, peerRequests, orders, trace, state: () => Ardianova.state, chat: (prompt) => runAgent("ardianova", "travel_concierge", prompt) };
}
