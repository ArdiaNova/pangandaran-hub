// Example tests for the generated network, the public manifest and hosting headers.
// Validates: Requirements 3.1 to 3.8, 8.1 to 8.8, 8.11, 8.12, 8.14, 13.2
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const SITE = fileURLToPath(new URL("..", import.meta.url));
const BUILD = join(SITE, "..", "..", "skills", "agentify-website", "scripts", "build_network.mjs");
const SERVE = join(SITE, "..", "..", "skills", "agentify-website", "scripts", "serve_site.mjs");
const readJson = async (file) => JSON.parse(await readFile(join(SITE, file), "utf8"));
const config = await readJson("samudra_pangandaran_tours.network.json");
const manifest = await readJson("agent-manifest.json");
const agents = config.tools.filter((t) => t.instructions);
const byName = Object.fromEntries(config.tools.map((t) => [t.name, t]));

test("exactly three agents, with the itinerary agent as front man", () => {
  assert.deepEqual(agents.map((a) => a.name), ["itinerary_agent", "safety_agent", "pricing_agent"]);
  assert.equal(manifest.networks[0].front_man, "itinerary_agent");
  assert.deepEqual(byName.itinerary_agent.tools.filter((t) => !t.startsWith("website_")), ["safety_agent", "pricing_agent"]);
});

test("every agent has a description and a parameters schema, with the required inputs", () => {
  for (const a of agents) {
    assert.ok(a.function.description, a.name);
    assert.equal(a.function.parameters.type, "object", a.name);
  }
  assert.deepEqual(byName.itinerary_agent.function.parameters.required, ["request"]);
  assert.deepEqual(byName.safety_agent.function.parameters.required, ["itinerary", "date"]);
  const pricing = byName.pricing_agent.function.parameters;
  assert.deepEqual(pricing.required, ["itinerary", "party_size"]);
  assert.ok(pricing.properties.transport && pricing.properties.budget_idr);
});

test("each agent lists only the website tools it needs", () => {
  const web = (name) => byName[name].tools.filter((t) => t.startsWith("website_")).sort();
  assert.deepEqual(web("itinerary_agent"), ["website_get_spots", "website_plan_itinerary"]);
  assert.deepEqual(web("safety_agent"), ["website_apply_safety_check", "website_get_conditions"]);
  assert.deepEqual(web("pricing_agent"), ["website_confirm_booking", "website_estimate_price"]);
});

test("instructions state the simulation, take facts from tools and hold no site data", async () => {
  const spots = (await readJson("data/spots.json")).spots;
  for (const a of agents) {
    const strings = config.commondefs.replacement_strings;
    const text = a.instructions.replace(/\{(\w+)\}/g, (_, key) => strings[key] ?? `{${key}}`);
    assert.match(text, /website_\* tool results/, a.name);
    assert.doesNotMatch(text, /demo_mode|aaosa|Determine|Fulfill/i, a.name);
    assert.doesNotMatch(text, /Rp\s?\d/, `${a.name} holds no prices`);
    for (const s of spots) assert.ok(!text.includes(s.name), `${a.name} names ${s.name}`);
  }
  const rules = config.commondefs.replacement_strings.grounding_rules;
  assert.match(rules, /simulated/i);
  assert.match(rules, /no payment/i);
  assert.match(rules, /tide, weather and surf data are simulated/i);
});

test("the manifest is closed, lists the six actions and the three chip prompts", () => {
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.deepEqual(manifest.allowed_peers, []);
  assert.deepEqual([...manifest.actions.agentTools].sort(), ["apply_safety_check", "confirm_booking", "estimate_price", "get_conditions", "get_spots", "plan_itinerary"]);
  assert.equal(manifest.linking.exports[0].network, "samudra_pangandaran_tours");
  assert.deepEqual(manifest.networks[0].sample_queries, [
    "Full-day family tour for 4 tomorrow morning",
    "Half-day surf & river trip with high-tide safety check",
    "Relaxed sunset + nature walk under Rp 1,000,000",
  ]);
  assert.equal(manifest.llm_router.base_url, "https://api.groq.com/openai/v1");
});

test("the generated files are current (build_network.mjs --check)", () => {
  const run = spawnSync("node", [BUILD, "samudra_pangandaran_tours.hocon", "--manifest", "agent-manifest.json", "--check"], { cwd: SITE, encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.doesNotMatch(run.stdout + run.stderr, /^ERROR/m);
});

async function publicFiles(dir = SITE, base = SITE) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (["node_modules", "runtime", "tests"].includes(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await publicFiles(full, base)));
    else if (/\.(json|hocon|js|html)$/.test(entry.name) && entry.name !== "package-lock.json") out.push(full);
  }
  return out;
}

test("no published or site file holds a key or token", async () => {
  const pattern = /gsk_[A-Za-z0-9]{10,}|sk-[A-Za-z0-9]{16,}|Bearer\s+[A-Za-z0-9._-]{16,}|"(api_?key|token|secret)"\s*:\s*"[^"]+"/i;
  for (const file of await publicFiles()) {
    assert.doesNotMatch(await readFile(file, "utf8"), pattern, file);
  }
});

test("_headers lists the public files with the CORS header", async () => {
  const text = await readFile(join(SITE, "_headers"), "utf8");
  for (const path of ["/agent-manifest.json", "/samudra_pangandaran_tours.network.json", "/agent-mcp.json", "/.well-known/nsdeploy.json", "/.well-known/nsdeploy-agent.json"]) {
    assert.match(text, new RegExp(`^${path.replace(/[.]/g, "\\.")}\\n  Access-Control-Allow-Origin: \\*$`, "m"), path);
  }
});

test("the skill's server sends the CORS header on the public files only", async () => {
  const child = spawn("node", [SERVE, SITE, "--port", "0"], { stdio: ["ignore", "pipe", "inherit"] });
  try {
    const url = await new Promise((resolve, reject) => {
      child.stdout.on("data", (d) => /Open (http\S+)/.exec(String(d)) && resolve(/Open (http\S+)/.exec(String(d))[1]));
      child.on("exit", () => reject(new Error("server exited")));
    });
    for (const file of ["agent-manifest.json", "samudra_pangandaran_tours.network.json", "agent-mcp.json", ".well-known/nsdeploy.json"]) {
      const response = await fetch(new URL(file, url));
      assert.equal(response.status, 200, file);
      assert.equal(response.headers.get("access-control-allow-origin"), "*", file);
    }
    assert.equal((await fetch(new URL("index.html", url))).headers.get("access-control-allow-origin"), null);
  } finally {
    child.kill();
  }
});
