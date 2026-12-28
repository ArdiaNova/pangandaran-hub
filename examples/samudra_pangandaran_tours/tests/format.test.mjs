// Feature: samudra-pangandaran-tours, Property 1: Money and time formatting
// Validates: Requirements 1.4, 1.5
import assert from "node:assert/strict";
import test from "node:test";
import fc from "fast-check";
import { escapeText, formatIdr, formatTimeWib, formatUsd } from "../js/format.js";

test("Property 1: formatIdr round-trips and formatUsd has the approx. label", () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 1_000_000_000_000 }), (n) => {
      const idr = formatIdr(n);
      assert.ok(idr.startsWith("Rp "));
      assert.equal(Number(idr.slice(3).replaceAll(".", "")), n);
      assert.ok(formatUsd(n).startsWith("approx. $"));
    }),
    { numRuns: 100 },
  );
});

test("Property 1: formatTimeWib gives HH:MM that parses back", () => {
  fc.assert(
    fc.property(fc.integer({ min: 0, max: 1439 }), (m) => {
      const text = formatTimeWib(m);
      assert.match(text, /^([01]\d|2[0-3]):[0-5]\d$/);
      const [h, min] = text.split(":").map(Number);
      assert.equal(h * 60 + min, m);
    }),
    { numRuns: 100 },
  );
});

test("examples", () => {
  assert.equal(formatIdr(1250000), "Rp 1.250.000");
  assert.equal(formatUsd(76.4), "approx. $76");
  assert.equal(formatTimeWib(375), "06:15");
  assert.equal(escapeText("<b>&</b>"), "&lt;b&gt;&amp;&lt;/b&gt;");
});
