// Settings modal and ProviderStore. Validates: Requirements 11.3 to 11.14
import assert from "node:assert/strict";
import test from "node:test";
import "./ui_setup.mjs";
import { GROQ_URL, DEFAULT_MODEL, ProviderStore, SettingsModal, applyToEngine, nextFocus, validateSetup, STORAGE_KEY } from "../js/settings-modal.js";
import { noticeForTraceEvent } from "../js/provider-notice.js";

class MemoryStorage {
  data = new Map();
  getItem(k) { return this.data.has(k) ? this.data.get(k) : null; }
  setItem(k, v) { this.data.set(k, String(v)); }
  removeItem(k) { this.data.delete(k); }
}

function setup() {
  const storage = new MemoryStorage();
  const saved = [];
  let cleared = 0;
  const modal = new SettingsModal({ store: new ProviderStore(storage), onSave: (s) => saved.push(s), onClear: () => (cleared += 1) });
  return { storage, saved, modal, cleared: () => cleared };
}

test("pre-fills Groq and the default model, masks the key field", () => {
  const { modal } = setup();
  const opener = document.createElement("button");
  modal.open(opener);
  assert.equal(modal.dialog.open, true);
  assert.equal(modal.urlInput.value, GROQ_URL);
  assert.equal(modal.modelInput.value, DEFAULT_MODEL);
  assert.equal(modal.keyInput.type, "password");
  assert.equal(modal.keyInput.value, "");
});

test("saving stores the setup in localStorage only and applies it to the engine without a reload", () => {
  const { modal, storage, saved } = setup();
  modal.open(document.createElement("button"));
  modal.keyInput.value = "gsk_testkey1234567890";
  modal.modelInput.value = '  "openai/gpt-oss-20b" ';
  modal.urlInput.value = "https://example.com/v1/";
  modal.form.dispatch("submit", { preventDefault() {} });
  assert.equal(saved.length, 1);
  assert.deepEqual(JSON.parse(storage.getItem(STORAGE_KEY)), { baseUrl: "https://example.com/v1", model: "openai/gpt-oss-20b", apiKey: "gsk_testkey1234567890" });
  assert.deepEqual([...storage.data.keys()], [STORAGE_KEY]);
  const engine = { top: { llm: { apiKey: "", baseUrl: "https://api.groq.com/openai/v1", mock: true, publisherFunded: true } } };
  applyToEngine(engine, saved[0]);
  assert.equal(engine.byokKey, "gsk_testkey1234567890");
  assert.equal(engine.modelOverride, "openai/gpt-oss-20b");
  assert.equal(engine.top.llm.baseUrl, "https://example.com/v1");
  assert.equal(engine.top.llm.apiKey, "gsk_testkey1234567890");
  assert.equal(engine.top.llm.mock, false);
  assert.equal(modal.dialog.open, false);
});

test("the saved key is not copied back into the field, and an empty field keeps it", () => {
  const { modal, storage, saved } = setup();
  new ProviderStore(storage).save({ baseUrl: GROQ_URL, model: DEFAULT_MODEL, apiKey: "gsk_keepme1234567890" });
  modal.open(document.createElement("button"));
  assert.equal(modal.keyInput.value, "");
  assert.match(modal.keyInput.placeholder, /saved/i);
  modal.modelInput.value = "other/model";
  modal.form.dispatch("submit", { preventDefault() {} });
  assert.equal(saved[0].apiKey, "gsk_keepme1234567890");
  assert.equal(saved[0].model, "other/model");
});

test("bad input is refused with a reason and nothing is saved", () => {
  assert.match(validateSetup({ baseUrl: "http://example.com/v1", model: "m", apiKey: "k" }), /https/);
  assert.match(validateSetup({ baseUrl: "not a url", model: "m", apiKey: "k" }), /full address/);
  assert.match(validateSetup({ baseUrl: "https://user:pw@example.com/v1", model: "m", apiKey: "k" }), /password/);
  assert.match(validateSetup({ baseUrl: GROQ_URL, model: " ", apiKey: "k" }), /model ID/);
  assert.match(validateSetup({ baseUrl: GROQ_URL, model: "m", apiKey: " " }), /key/);
  assert.equal(validateSetup({ baseUrl: "http://localhost:11434/v1", model: "m", apiKey: "k" }), null);
  const { modal, storage, saved } = setup();
  modal.open(document.createElement("button"));
  modal.form.dispatch("submit", { preventDefault() {} });
  assert.equal(saved.length, 0);
  assert.equal(storage.data.size, 0);
  assert.match(modal.hint.textContent, /key/i);
});

test("the clear control removes the saved setup", () => {
  const { modal, storage, cleared } = setup();
  new ProviderStore(storage).save({ baseUrl: GROQ_URL, model: DEFAULT_MODEL, apiKey: "gsk_gone1234567890" });
  modal.open(document.createElement("button"));
  modal.clear.dispatch("click");
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(cleared(), 1);
  assert.equal(new ProviderStore(storage).hasKey(), false);
});

test("Escape closes the dialog and focus returns to the opener", () => {
  const { modal } = setup();
  const opener = document.createElement("button");
  modal.open(opener);
  modal.dialog.pressEscape();
  assert.equal(modal.dialog.open, false);
  assert.equal(opener.focused, true);
  opener.focused = false;
  modal.open(opener);
  modal.dialog.dispatch("keydown", { key: "Escape" });
  assert.equal(modal.dialog.open, false);
  assert.equal(opener.focused, true);
});

test("Tab and Shift+Tab stay inside the dialog", () => {
  const items = ["a", "b", "c"];
  assert.equal(nextFocus(items, "c", false), "a");
  assert.equal(nextFocus(items, "a", true), "c");
  assert.equal(nextFocus(items, "b", false), "c");
  assert.equal(nextFocus(items, "outside", false), "a");
  assert.equal(nextFocus(items, "outside", true), "c");
  const { modal } = setup();
  modal.open(document.createElement("button"));
  const focusables = modal.focusables();
  document.activeElement = focusables.at(-1);
  modal.dialog.dispatch("keydown", { key: "Tab", shiftKey: false, preventDefault() {} });
  assert.equal(focusables[0].focused, true);
  document.activeElement = focusables[0];
  focusables.at(-1).focused = false;
  modal.dialog.dispatch("keydown", { key: "Tab", shiftKey: true, preventDefault() {} });
  assert.equal(focusables.at(-1).focused, true);
  document.activeElement = null;
});

test("404 says to change the model ID and 401 or 403 to check the key; other statuses give no advice", () => {
  assert.match(noticeForTraceEvent({ kind: "model_call", httpStatus: 404 }), /change the model ID/);
  assert.match(noticeForTraceEvent({ kind: "model_call", httpStatus: 401 }), /check the key/);
  assert.match(noticeForTraceEvent({ kind: "model_call", httpStatus: 403 }), /check the key/);
  assert.equal(noticeForTraceEvent({ kind: "model_call", httpStatus: 500 }), null);
  assert.equal(noticeForTraceEvent({ kind: "tool", httpStatus: 404 }), null);
});
