// Vercel ignores _headers, so each site's vercel.json must send exactly the same headers.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const SITES = ["pangandaran_hub", "teras_laut_guesthouse", "samudra_pangandaran_tours", "pesisir_karya_umkm"];
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
function parseHeaders(text) {
  const rules = {};
  let current = null;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    if (!/^\s/.test(line)) { current = line.trim(); rules[current] = {}; continue; }
    const [key, ...rest] = line.trim().split(":");
    rules[current][key.trim()] = rest.join(":").trim();
  }
  return rules;
}
for (const site of SITES) {
  test(`${site}: vercel.json matches _headers`, () => {
    const expected = parseHeaders(read(`${site}/_headers`));
    const actual = Object.fromEntries(JSON.parse(read(`${site}/vercel.json`)).headers.map((r) => [r.source, Object.fromEntries(r.headers.map((h) => [h.key, h.value]))]));
    assert.deepEqual(actual, expected);
    assert.match(actual["/runtime/sandbox-worker.js"]["Content-Security-Policy"], /connect-src 'none'/);
  });
}
