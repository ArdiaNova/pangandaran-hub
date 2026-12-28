// Feature: samudra-pangandaran-tours, Property 14: Output is rendered inert
// Validates: Requirements 13.5, 13.6
import assert from "node:assert/strict";
import test from "node:test";
import fc from "fast-check";
import "./ui_setup.mjs";
import { appendInert, renderInert } from "../js/render.js";

test("Property 14: any string, including markup, becomes text and creates no element", () => {
  const created = [];
  const original = document.createElement.bind(document);
  document.createElement = (tag) => (created.push(tag), original(tag));
  try {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.constantFrom("<script>alert(1)</script>", "<img src=x onerror=alert(1)>", "&lt;b&gt;", "</div><b>")), (text) => {
        const container = original("div");
        const before = created.length;
        renderInert(container, text);
        assert.equal(container.textContent, text);
        assert.equal(container.children.length, 0);
        assert.equal(created.length, before, "renderInert created an element");
      }),
      { numRuns: 200 },
    );
  } finally {
    document.createElement = original;
  }
});

test("appendInert adds one element whose text is the string", () => {
  const parent = document.createElement("div");
  const child = appendInert(parent, "p", "<b>hi</b>");
  assert.equal(parent.children.length, 1);
  assert.equal(child.textContent, "<b>hi</b>");
  assert.equal(child.children.length, 0);
});
