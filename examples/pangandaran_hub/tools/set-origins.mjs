// Switch all four sites between their local and production addresses, then rebuild the
// generated network files.
//   node tools/set-origins.mjs dev    local testing on 127.0.0.1:8090-8093
//   node tools/set-origins.mjs prod   the Vercel deployment (commit this state)
//   node tools/set-origins.mjs        print the current state
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const EXAMPLES = fileURLToPath(new URL("../../", import.meta.url));
const config = JSON.parse(readFileSync(new URL("../origins.json", import.meta.url), "utf8"));
const FILES = [
  "pangandaran_hub/js/peers.js", "pangandaran_hub/pangandaran_hub.hocon", "pangandaran_hub/agent-manifest.json",
  "teras_laut_guesthouse/bridge/bridge-actions.js", "teras_laut_guesthouse/data/business.json",
  "samudra_pangandaran_tours/bridge/bridge-actions.js",
  "pesisir_karya_umkm/bridge/bridge-actions.js", "pesisir_karya_umkm/bridge/reservation-window.js", "pesisir_karya_umkm/data/business.json",
];
const SITES = ["pangandaran_hub", "teras_laut_guesthouse", "samudra_pangandaran_tours", "pesisir_karya_umkm"];
const read = (f) => readFileSync(EXAMPLES + f, "utf8");
function current() {
  const text = FILES.map(read).join("\n");
  const has = (mode) => Object.values(config[mode]).some((o) => text.includes(o));
  return has("dev") && has("prod") ? "mixed" : has("prod") ? "prod" : has("dev") ? "dev" : "unknown";
}
const target = process.argv[2];
if (!target) { console.log(`Current origins: ${current()}`); process.exit(0); }
if (!["dev", "prod"].includes(target)) { console.error("Usage: node tools/set-origins.mjs dev|prod"); process.exit(2); }
const from = target === "dev" ? "prod" : "dev";
let total = 0;
for (const file of FILES) {
  let text = read(file), n = 0;
  for (const role of Object.keys(config.dev)) {
    const parts = text.split(config[from][role]);
    n += parts.length - 1;
    text = parts.join(config[target][role]);
  }
  if (n) writeFileSync(EXAMPLES + file, text);
  total += n;
}
const build = EXAMPLES + "../skills/agentify-website/scripts/build_network.mjs";
for (const site of SITES) {
  const run = spawnSync(process.execPath, [build, `${site}.hocon`, "--manifest", "agent-manifest.json"], { cwd: EXAMPLES + site, encoding: "utf8" });
  if (run.status !== 0) { console.error(`Rebuild failed for ${site}:\n${run.stdout}${run.stderr}`); process.exit(1); }
}
console.log(`Switched ${total} addresses to ${target}; rebuilt ${SITES.length} sites. Now: ${current()}`);
