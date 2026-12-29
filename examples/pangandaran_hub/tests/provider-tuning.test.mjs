import assert from "node:assert/strict";
import test from "node:test";
import { tuneRequest } from "../js/provider-tuning.js";
const body = (init) => JSON.parse(init.body);
test("DeepSeek chat requests get non-thinking mode", () => {
  const init = { method: "POST", body: JSON.stringify({ model: "deepseek-flash", messages: [] }) };
  assert.deepEqual(body(tuneRequest("https://api.deepseek.com/chat/completions", init)).thinking, { type: "disabled" });
});
test("a setting the page already chose is kept", () => {
  const init = { body: JSON.stringify({ thinking: { type: "enabled" } }) };
  assert.deepEqual(body(tuneRequest("https://api.deepseek.com/chat/completions", init)).thinking, { type: "enabled" });
});
test("other hosts and other paths are untouched", () => {
  const init = { body: JSON.stringify({ model: "x" }) };
  assert.equal(tuneRequest("https://api.groq.com/openai/v1/chat/completions", init), init);
  assert.equal(tuneRequest("https://api.deepseek.com/models", init), init);
  assert.equal(tuneRequest("https://pesisirkaryaumkm.vercel.app/agent-manifest.json", init), init);
});
