// While Instant Demo runs, the page may fetch only the four static site origins. Anything
// else is blocked and recorded, so a test (and the proof panel) can show no model provider,
// weather, map, payment, analytics or font service was contacted.
export class BlockedRequestError extends Error {
  constructor(url) {
    super(`Instant Demo contacts only the four demo sites. Blocked: ${url}`);
    this.name = "BlockedRequestError";
  }
}

export function installRequestGuard({ allowedOrigins, target = globalThis }) {
  const allowed = new Set(allowedOrigins);
  const original = target.fetch;
  const requests = [];
  const blocked = [];
  target.fetch = async (input, init) => {
    const raw = typeof input === "string" ? input : input?.url ?? String(input);
    let origin;
    try { origin = new URL(raw, target.location?.href ?? "http://localhost/").origin; } catch { origin = "invalid"; }
    requests.push(origin);
    if (!allowed.has(origin)) {
      blocked.push(origin);
      throw new BlockedRequestError(origin);
    }
    return original(input, init);
  };
  return {
    requests, blocked,
    origins: () => [...new Set(requests)],
    uninstall: () => { target.fetch = original; },
  };
}

// A business site that redirects a request is not the site the visitor approved. For the peer
// origins the page asks the browser to fail on any redirect, and then explains why, so the
// runtime never reads files from wherever the redirect pointed.
export class RedirectRefusedError extends Error {
  constructor(url) {
    super(`Refused: ${new URL(url).host} redirected this request. Pangandaran Hub does not follow redirects from a business site. Ask the business for its exact published address.`);
    this.name = "RedirectRefusedError";
  }
}
const isRedirect = (r) => r && (r.type === "opaqueredirect" || (r.status >= 300 && r.status < 400));
export function installRedirectRefusal({ origins, target = globalThis }) {
  const peers = new Set(origins);
  const original = target.fetch;
  target.fetch = async (input, init) => {
    const raw = typeof input === "string" ? input : input?.url ?? String(input);
    let url;
    try { url = new URL(raw, target.location?.href ?? "http://localhost/"); } catch { return original(input, init); }
    if (!peers.has(url.origin)) return original(input, init);
    try {
      return await original(input, { ...init, redirect: "error" });
    } catch (error) {
      // The browser reports a redirect and an unreachable site the same way. Tell them apart.
      let probe = null;
      try { probe = await original(url.href, { method: "GET", credentials: "omit", redirect: "manual", cache: "no-store" }); } catch { /* unreachable: keep the original error */ }
      if (isRedirect(probe)) throw new RedirectRefusedError(url.href);
      throw error;
    }
  };
  return { uninstall: () => { target.fetch = original; } };
}
