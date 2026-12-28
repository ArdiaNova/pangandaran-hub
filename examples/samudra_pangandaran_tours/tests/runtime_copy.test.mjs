// Checks that runtime/ is a byte-for-byte copy of the skill's runtime/.
// Run: node --test "examples/samudra_pangandaran_tours/tests/*.test.mjs"
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const COPY = join(HERE, "..", "runtime");
const SOURCE = join(HERE, "..", "..", "..", "skills", "agentify-website", "runtime");

async function listFiles(dir, base = dir) {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await listFiles(full, base)));
    else out.push(full.slice(base.length + 1));
  }
  return out.sort();
}

test("runtime/ matches the skill runtime byte for byte", async () => {
  const source = await listFiles(SOURCE);
  const copy = await listFiles(COPY);
  assert.deepEqual(copy, source);
  for (const file of source) {
    const a = await readFile(join(SOURCE, file));
    const b = await readFile(join(COPY, file));
    assert.ok(a.equals(b), `${file} differs`);
  }
});
