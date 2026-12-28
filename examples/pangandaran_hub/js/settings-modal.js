// The Settings modal and the saved Provider_Setup (key, provider URL, model ID).
// The site layer writes only to localStorage. The runtime keeps its own per-tab copy
// (sessionStorage, and a cookie on loopback hosts); the README says so.
import { renderInert } from "./render.js";
import { normalizeModelName } from "../runtime/model.js";

export const GROQ_URL = "https://api.groq.com/openai/v1";
export const DEFAULT_MODEL = "openai/gpt-oss-120b";
export const STORAGE_KEY = "pangandaran_hub.provider";

export class ProviderStore {
  constructor(storage = globalThis.localStorage) {
    this.storage = storage;
  }

  static defaults() {
    return { baseUrl: GROQ_URL, model: DEFAULT_MODEL, apiKey: "" };
  }

  load() {
    try {
      const saved = JSON.parse(this.storage.getItem(STORAGE_KEY) || "null");
      if (!saved || typeof saved !== "object") return ProviderStore.defaults();
      const d = ProviderStore.defaults();
      return {
        baseUrl: typeof saved.baseUrl === "string" && saved.baseUrl ? saved.baseUrl : d.baseUrl,
        model: typeof saved.model === "string" && saved.model ? saved.model : d.model,
        apiKey: typeof saved.apiKey === "string" ? saved.apiKey : "",
      };
    } catch {
      return ProviderStore.defaults();
    }
  }

  save(setup) {
    const clean = { baseUrl: setup.baseUrl.trim().replace(/\/+$/, ""), model: normalizeModelName(setup.model), apiKey: setup.apiKey.trim() };
    this.storage.setItem(STORAGE_KEY, JSON.stringify(clean));
    return clean;
  }

  /** Removes the whole saved setup, key included. */
  clear() {
    this.storage.removeItem(STORAGE_KEY);
  }

  hasKey() {
    return this.load().apiKey !== "";
  }
}

/** Returns a reason when the setup cannot be used, otherwise null. */
export function validateSetup({ baseUrl, model, apiKey }) {
  let url;
  try {
    url = new URL(baseUrl.trim());
  } catch {
    return "Enter the provider URL as a full address, such as https://api.groq.com/openai/v1.";
  }
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
    return "The provider URL must start with https://. Plain http is allowed only for a model on this computer.";
  }
  if (url.username || url.password || url.search || url.hash) return "The provider URL must not hold a name, password or query. Put the key in the key field.";
  if (!normalizeModelName(model)) return "Enter a model ID.";
  if (!apiKey.trim()) return "Enter your API key.";
  return null;
}

/** Points the running engine at a setup, so the next request uses it with no reload. */
export function applyToEngine(engine, setup) {
  engine.byokKey = setup.apiKey;
  engine.routerOverride = setup.baseUrl;
  engine.modelOverride = normalizeModelName(setup.model);
  engine.mockLLM = false;
  engine.publisherFundedLLM = false;
  const llm = engine.top?.llm;
  if (llm) {
    llm.apiKey = setup.apiKey;
    llm.baseUrl = setup.baseUrl.replace(/\/$/, "");
    llm.mock = false;
    llm.publisherFunded = false;
  }
}

/** The element Tab or Shift+Tab should reach next, keeping focus inside `focusables`. */
export function nextFocus(focusables, active, backwards) {
  if (!focusables.length) return null;
  const index = focusables.indexOf(active);
  if (index === -1) return backwards ? focusables.at(-1) : focusables[0];
  const next = index + (backwards ? -1 : 1);
  return focusables[(next + focusables.length) % focusables.length];
}

export class SettingsModal {
  /**
   * :param store: A ProviderStore.
   * :param onSave: Called with the saved setup.
   * :param onClear: Called after the saved setup is removed.
   */
  constructor({ store, onSave, onClear }) {
    this.store = store;
    this.onSave = onSave;
    this.onClear = onClear;
    this.opener = null;
    this.build();
  }

  field(id, labelText, type, extra = {}) {
    const label = document.createElement("label");
    label.setAttribute("for", id);
    renderInert(label, labelText);
    const input = document.createElement("input");
    input.id = id;
    input.type = type;
    input.autocomplete = "off";
    for (const [k, v] of Object.entries(extra)) input.setAttribute(k, v);
    return { label, input };
  }

  button(text, type, className) {
    const b = document.createElement("button");
    b.type = type;
    if (className) b.className = className;
    renderInert(b, text);
    return b;
  }

  build() {
    const dialog = document.createElement("dialog");
    dialog.id = "settings-dialog";
    dialog.setAttribute("aria-labelledby", "settings-title");
    const title = document.createElement("h2");
    title.id = "settings-title";
    renderInert(title, "Model settings");
    const intro = document.createElement("p");
    renderInert(intro, "Your key stays in this browser and is sent only to the provider URL below. Use a key with a low spending limit.");
    const key = this.field("settings-key", "API key", "password", { placeholder: "Paste your key" });
    const url = this.field("settings-url", "Provider URL", "url");
    const model = this.field("settings-model", "Model ID", "text");
    this.hint = document.createElement("p");
    this.hint.setAttribute("role", "alert");
    this.save = this.button("Save", "submit");
    this.cancel = this.button("Close", "button");
    this.clear = this.button("Clear saved setup", "button", "danger");
    const form = document.createElement("form");
    form.append(key.label, key.input, url.label, url.input, model.label, model.input, this.hint, this.save, this.cancel, this.clear);
    dialog.append(title, intro, form);
    Object.assign(this, { dialog, form, keyInput: key.input, urlInput: url.input, modelInput: model.input });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      this.submit();
    });
    this.cancel.addEventListener("click", () => this.close());
    this.clear.addEventListener("click", () => this.clearSaved());
    dialog.addEventListener("keydown", (event) => this.keydown(event));
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      this.close();
    });
    document.body.append(dialog);
  }

  focusables() {
    return [this.keyInput, this.urlInput, this.modelInput, this.save, this.cancel, this.clear];
  }

  keydown(event) {
    if (event.key === "Escape") {
      event.preventDefault?.();
      this.close();
    } else if (event.key === "Tab") {
      const next = nextFocus(this.focusables(), document.activeElement, event.shiftKey);
      if (next) {
        event.preventDefault?.();
        next.focus();
      }
    }
  }

  open(opener = document.activeElement) {
    this.opener = opener;
    const saved = this.store.load();
    // The saved key is not copied into the field. An empty field keeps the saved key.
    this.keyInput.value = "";
    this.keyInput.placeholder = saved.apiKey ? "A key is saved. Leave empty to keep it." : "Paste your key";
    this.urlInput.value = saved.baseUrl;
    this.modelInput.value = saved.model;
    renderInert(this.hint, "");
    this.dialog.showModal();
    this.keyInput.focus();
  }

  close() {
    if (this.dialog.open) this.dialog.close();
    this.opener?.focus?.();
  }

  submit() {
    const saved = this.store.load();
    const setup = {
      baseUrl: this.urlInput.value,
      model: this.modelInput.value,
      apiKey: this.keyInput.value.trim() || saved.apiKey,
    };
    const problem = validateSetup(setup);
    if (problem) {
      renderInert(this.hint, problem);
      return false;
    }
    const clean = this.store.save(setup);
    this.keyInput.value = "";
    this.onSave?.(clean);
    this.close();
    return true;
  }

  clearSaved() {
    this.store.clear();
    this.keyInput.value = "";
    this.urlInput.value = GROQ_URL;
    this.modelInput.value = DEFAULT_MODEL;
    renderInert(this.hint, "Saved setup cleared.");
    this.onClear?.();
  }
}
