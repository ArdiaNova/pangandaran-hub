// Per-provider request settings the runtime does not send. DeepSeek models think before every
// answer by default; across the ~25 model calls of one trip that exceeds the runtime's 90
// seconds per message. Non-thinking mode keeps tool calling and answers in a few seconds.
// Only chat-completion requests to the listed hosts are changed, and only fields the page did
// not set itself. Nothing is added to requests to any other host.
export const PROVIDER_SETTINGS = {
  "api.deepseek.com": { thinking: { type: "disabled" } },
};
export function tuneRequest(url, init) {
  let host, path;
  try { ({ host, pathname: path } = new URL(url)); } catch { return init; }
  const extra = PROVIDER_SETTINGS[host];
  if (!extra || !path.endsWith("/chat/completions") || typeof init?.body !== "string") return init;
  let body;
  try { body = JSON.parse(init.body); } catch { return init; }
  for (const [key, value] of Object.entries(extra)) if (!(key in body)) body[key] = value;
  return { ...init, body: JSON.stringify(body) };
}
export function installProviderTuning(target = globalThis) {
  const original = target.fetch;
  target.fetch = (input, init) => original(input, tuneRequest(typeof input === "string" ? input : input?.url ?? String(input), init));
  return { uninstall: () => { target.fetch = original; } };
}
