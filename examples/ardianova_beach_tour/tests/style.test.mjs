// Dark theme tokens and layout basics. Validates: Requirements 1.6, 1.7, 1.8
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const tokens = Object.fromEntries([...css.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]));

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test("surfaces are dark, accents are gold and silver", () => {
  for (const name of ["bg", "surface", "surface-2"]) assert.ok(luminance(tokens[name]) < 0.03, name);
  assert.ok(tokens.gold && tokens.silver);
});

test("text and controls meet 4.5:1", () => {
  const pairs = [
    ["text", "bg"], ["text", "surface"], ["text", "surface-2"],
    ["muted", "bg"], ["muted", "surface"], ["muted", "surface-2"],
    ["gold", "bg"], ["gold", "surface"], ["silver", "bg"], ["silver", "surface-2"],
  ];
  for (const [fg, bg] of pairs) assert.ok(contrast(tokens[fg], tokens[bg]) >= 4.5, `${fg} on ${bg}: ${contrast(tokens[fg], tokens[bg]).toFixed(2)}`);
  assert.ok(contrast("#ffffff", tokens["gold-deep"]) >= 4.5, "white on gold-deep (buttons, runtime Send button)");
  assert.ok(contrast("#ffffff", "#3a3320") >= 4.5, "visitor message bubble");
});

test("mobile-first: viewport meta, hidden horizontal overflow, single column by default", () => {
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(css, /overflow-x: hidden/);
  assert.match(css, /\.grid \{[^}]*grid-template-columns: 1fr/);
  assert.doesNotMatch(css, /(?<!-)width:\s*\d{3,}px/);
});

test("the runtime's white cards, choices, forms and dialogs are put on dark surfaces", () => {
  for (const selector of [".ns-widget", ".ns-modal-card", ".ns-w-choice", ".ns-consent", ".ns-linker"]) {
    assert.match(css, new RegExp(`#agent-app ${selector.replace(".", "\\.")}[^{]*\\{[^}]*background: var\\(--surface`), selector);
  }
  assert.match(css, /#agent-app \.ns-rich a \{ color: var\(--gold\)/);
});
