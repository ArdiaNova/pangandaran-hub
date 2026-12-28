import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { freshnessOf } from "../src/freshness.mjs";
import { ValidationError, assertSafeKeys, readJson, validate } from "../src/validate.mjs";

const load = async (path) => JSON.parse(await readFile(new URL(path, import.meta.url), "utf8"));
const businessSchema = await load("../schemas/business.schema.json");
const demoBusiness = await load("../examples/guesthouse/business.json");

test("valid synthetic business passes", () => {
  assert.deepEqual(validate(businessSchema, demoBusiness), { ok: true, issues: [] });
});

test("missing and additional properties fail closed", () => {
  const { name, ...missing } = demoBusiness;
  const a = validate(businessSchema, missing);
  assert.equal(a.ok, false);
  assert.ok(a.issues.some((i) => i.includes("data.name: required")));
  const b = validate(businessSchema, { ...demoBusiness, apiKey: "must-not-enter-data" });
  assert.equal(b.ok, false);
  assert.ok(b.issues.some((i) => i.includes("unexpected property")));
});

test("unsafe object keys are refused at any depth", () => {
  const unsafe = JSON.parse('{"safe":{"constructor":{"x":1}}}');
  assert.throws(() => assertSafeKeys(unsafe), ValidationError);
});

test("readJson refuses unsafe JSON keys", async () => {
  const temp = new URL("./unsafe.tmp.json", import.meta.url);
  const { writeFile, unlink } = await import("node:fs/promises");
  await writeFile(temp, '{"__proto__":{"polluted":true}}');
  try { await assert.rejects(readJson(temp), ValidationError); }
  finally { await unlink(temp); }
});

test("synthetic fixture is current but visibly synthetic", () => {
  const result = freshnessOf(demoBusiness.provenance, new Date("2030-01-01T00:00:00Z"));
  assert.deepEqual(result, { status: "synthetic", current: true, reason: "Synthetic demo fixture." });
});

test("expired live data becomes stale without mutation", () => {
  const provenance = { ...demoBusiness.provenance, dataStatus: "live", validUntil: "2027-01-01T00:00:00Z" };
  const before = JSON.stringify(provenance);
  const result = freshnessOf(provenance, new Date("2027-01-02T00:00:00Z"));
  assert.equal(result.status, "stale");
  assert.equal(result.current, false);
  assert.equal(JSON.stringify(provenance), before);
});

test("live non-expired and owner-marked stale records are distinguished", () => {
  const live = { ...demoBusiness.provenance, dataStatus: "live", validUntil: "2027-02-01T00:00:00Z" };
  assert.equal(freshnessOf(live, new Date("2027-01-02T00:00:00Z")).status, "live");
  assert.equal(freshnessOf({ ...live, dataStatus: "stale" }, new Date("2027-01-02T00:00:00Z")).status, "stale");
});
