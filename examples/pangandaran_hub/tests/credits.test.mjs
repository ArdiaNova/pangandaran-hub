// Validates: Requirement 17 (licences and credit): every bundled image is credited, on the policies page too.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
test("every image has a credit with author, licence and source, and the policies page names them", () => {
  const { credits } = JSON.parse(read("data/credits.json"));
  const files = readdirSync(new URL("../img/", import.meta.url)).map((f) => `img/${f}`);
  assert.deepEqual(credits.map((c) => c.asset).sort(), files.filter((f) => !f.endsWith(".svg")).sort());
  const policies = read("policies.html");
  for (const c of credits) {
    for (const key of ["title", "author", "license", "licenseUrl", "source"]) assert.ok(c[key], `${c.asset} ${key}`);
    assert.ok(policies.includes(c.author) && policies.includes(c.license) && policies.includes(c.source), c.asset);
  }
});
test("the site declares its licence and ships the licence text", () => {
  assert.equal(JSON.parse(read("package.json")).license, "Apache-2.0");
  assert.match(read("LICENSE"), /Apache License\s+Version 2\.0/);
});
