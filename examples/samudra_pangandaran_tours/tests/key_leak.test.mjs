// Feature: samudra-pangandaran-tours, Property 13: The API key never leaks
// Validates: Requirements 10.7, 11.9, 11.10
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import fc from "fast-check";
import "./ui_setup.mjs";
import { LlmClient } from "../runtime/llm.js";
import { TraceBus } from "../runtime/trace.js";
import { createTracePanel } from "../js/trace-panel.js";
import { readFileSync } from "node:fs";

const PROVIDER = "https://provider.example/v1";
const SITE_ORIGIN = "http://localhost:8081";
const OK_STREAM = 'data: {"model":"m","choices":[{"delta":{"content":"hi"},"finish_reason":null}]}\n\ndata: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n';
const keyArb = fc.stringMatching(/^[A-Za-z0-9_-]{12,40}$/);

async function run(key, reply) {
  const requests = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init = {}) => {
    requests.push({ url: String(url), headers: init.headers ?? {}, body: String(init.body ?? "") });
    return reply();
  };
  const bus = new TraceBus();
  const root = document.createElement("div");
  const panel = createTracePanel(bus, root, { getKey: () => key });
  const llm = new LlmClient({ baseUrl: PROVIDER, apiKey: key, trace: bus, mock: false });
  const agent = bus.start("agent", { agent: "itinerary_agent" });
  const outcome = await llm.chat({ model: "m", messages: [{ role: "user", content: "plan" }], tools: [], origin: "x", parentSpan: agent }).then(() => "ok", (e) => e);
  bus.end(agent);
  globalThis.fetch = realFetch;
  return { requests, outcome, text: panel.list.children.map((li) => li.textContent).join("\n"), events: JSON.stringify(bus.events) };
}

test("Property 13: the key reaches only the provider URL and no trace text, event, URL or body", async () => {
  await fc.assert(
    fc.asyncProperty(keyArb, fc.constantFrom("ok", "401-echo", "404-echo"), async (key, mode) => {
      const reply = () => mode === "ok"
        ? new Response(OK_STREAM, { status: 200, headers: { "Content-Type": "text/event-stream" } })
        : new Response(JSON.stringify({ error: { message: `Invalid API key ${key}` } }), { status: mode === "401-echo" ? 401 : 404 });
      const { requests, outcome, text, events } = await run(key, reply);
      assert.equal(requests.length, 1);
      for (const r of requests) {
        assert.ok(r.url.startsWith(PROVIDER), r.url);
        assert.ok(!r.url.includes(key));
        assert.ok(!r.body.includes(key));
        assert.ok(!r.url.startsWith(SITE_ORIGIN));
      }
      assert.ok(JSON.stringify(requests[0].headers).includes(key), "the key is sent to the provider");
      assert.ok(!text.includes(key), "panel text");
      assert.ok(!events.includes(key), "trace events");
      if (outcome instanceof Error) assert.ok(!outcome.message.includes(key), "error message");
    }),
    { numRuns: 100 },
  );
});

test("the site's own files never put a key in a URL or send one to another host", async () => {
  const site = fileURLToPath(new URL("..", import.meta.url));
  const files = [];
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      if (["node_modules", "runtime", "tests", ".well-known"].includes(entry.name)) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (/\.(js|html|css)$/.test(entry.name)) files.push(full);
    }
  };
  await walk(site);
  const allowed = new Set(["api.groq.com", "www.w3.org", "localhost", "127.0.0.1", "[::1]", "console.groq.com", "commons.wikimedia.org", "partner.example", "example.com"]);
  // The hub is the one caller this site names, at its local or production address.
  const hub = JSON.parse(readFileSync(new URL("../../pangandaran_hub/origins.json", import.meta.url), "utf8"));
  for (const mode of ["dev", "prod"]) allowed.add(new URL(hub[mode].hub).host);
  for (const file of files) {
    const text = await readFile(file, "utf8");
    for (const m of text.matchAll(/https?:\/\/([A-Za-z0-9\[][^\s/"'`)<>]*)/g)) assert.ok(allowed.has(m[1].replace(/:\d+$/, "")), `${file} mentions ${m[1]}`);
    assert.doesNotMatch(text, /[?&]key=|searchParams\.(set|append)\(["']key/i, file);
  }
});
