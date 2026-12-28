# Samudra Pangandaran Tours

A coastal tour planner for Pangandaran, West Java, Indonesia. Three agents run in the
visitor's browser, with no site server:

| Agent | Job |
| --- | --- |
| `itinerary_agent` (front man) | Builds a route in page code: least travel between spots, inside opening hours, sunrise first and sunset last when asked. Hands it to the other two. |
| `safety_agent` | Checks the itinerary against simulated tide, weather and surf. Page code decides what is risky and swaps risky water activities for land alternatives, naming the reading and the limit. |
| `pricing_agent` | Prices the revised itinerary in IDR with an approximate USD total, reports any amount over budget with a cheaper option, and makes a simulated booking only after the visitor confirms. |

Everything the agents say about spots, conditions and prices comes from the page's data
files (`data/spots.json`, `data/conditions.json`, `data/prices.json`) through the six site
actions. Routes, risk and prices are computed in page code, never by the model.
**Bookings are simulated, no payment is taken, and the tide, weather and surf data are
simulated.**

## Run it

```shell
node skills/agentify-website/scripts/serve_site.mjs examples/samudra_pangandaran_tours --port 8081
```

Open `http://localhost:8081/`. Use a server, not `index.html` from disk: browsers do not run
the page's modules from a file. The server sends the CORS header on the public agent files.

1. Select **Settings** and enter your provider key. The URL and model are pre-filled with
   Groq and `openai/gpt-oss-120b`. Any OpenAI-compatible provider URL and model ID work.
2. Select a **Quick Try** chip, or type a request. Open **Live Agent Trace** to watch the
   hand-offs.

With no key saved, a chip opens Settings and keeps its prompt, then sends it when you save.

## Network and discovery

- Manifest: `/agent-manifest.json`. Network file: `/samudra_pangandaran_tours.network.json`.
  Locally these are `http://localhost:8081/agent-manifest.json` and
  `http://localhost:8081/samudra_pangandaran_tours.network.json`.
- Network URL for other sites: `<site origin>/samudra_pangandaran_tours`, for example
  `http://localhost:8081/samudra_pangandaran_tours`.
- The manifest is closed to partners (`peer_policy.mode: "closed"`, empty `allowed_peers`).
  This network calls no other site.

### List it from another site, such as a guesthouse

In the other site's `.hocon`, add the network URL to the `tools` of the agent that should
call it, and a label in `link_labels`:

```hocon
"link_labels": { "https://beach-tour.example/samudra_pangandaran_tours": "Samudra Pangandaran Tours" },
...
"tools": [ "https://beach-tour.example/samudra_pangandaran_tours" ]
```

Then add this site's origin to `allowed_peers` in that site's `agent-manifest.json`, and
build again. The reads this site shares with other agent sites through `bridge/` are
`get_spots`, `get_conditions` and `estimate_price`. The booking is never shared. The bridge
accepts calls only from the origins in `bridge/bridge-actions.js` (`CALLERS`): change that list
to your partner's origin before you publish.

### Sample queries

- Full-day family tour for 4 tomorrow morning
- Half-day surf & river trip with high-tide safety check
- Relaxed sunset + nature walk under Rp 1,000,000

## Your key and what is stored

- The Settings modal saves the provider URL, model ID and key in this browser's
  `localStorage` under `samudra.provider`. **Clear saved setup** removes it.
- The key is sent only to the provider URL you set. It is not placed in a URL, a prompt, an
  action argument, a trace entry or any request to this site.
- The agent runtime in `runtime/` is unchanged and keeps its own copies: a per-tab copy of
  the key in `sessionStorage`, and on loopback hosts (`localhost`, `127.0.0.1`, `[::1]`) a
  cookie holding its saved setups. The Settings modal does not write to either, but the
  runtime may. Clear site data in your browser to remove them.
- Your messages and the page data the agents read go to the provider you choose.
- Use a key with a low spending limit. A run makes several model calls.
- Text from the model and from you is shown as plain text by this site's own code. The
  runtime's chat bubbles are drawn by the runtime.

## Check it

```shell
node skills/agentify-website/scripts/build_network.mjs examples/samudra_pangandaran_tours/samudra_pangandaran_tours.hocon --manifest examples/samudra_pangandaran_tours/agent-manifest.json --check
cd examples/samudra_pangandaran_tours && npm install && npm test
node conformance/check_site.mjs http://localhost:8081/ --local-site --scripted-only
```

The tests use `fast-check` (installed by `npm install` in this folder) and the runtime's real
registry with a scripted model. They never call a provider. The conformance script needs
Node 22 or newer and Chrome or Chromium. `--scripted-only` skips its one real model request.
Rebuild with the first command after any change to the `.hocon` or the manifest; do not
edit the generated files (`samudra_pangandaran_tours.network.json`, `agent-mcp.json`,
`.well-known/`, `bridge/action-bridge.html`, `bridge/agent-manifest.json`).

## Files

- `index.html`, `styles.css`, `site.js`: the page, the spot cards, the price list, the
  booking dialog and the assistant mount.
- `site-actions.js`: the six actions. `bridge/bridge-actions.js`: the three shared reads.
- `js/`: `planner`, `safety`, `pricing`, `format` (pure logic), `tour-state`, `booking`,
  `data-store`, `read-models`, `settings-modal`, `trace-panel`, `chips`, `render`.
- `data/`: spots, simulated conditions (days are relative to today), prices and `credits.json`.
- `img/`: photos from Wikimedia Commons (CC BY or CC BY-SA), resized. The author, licence and source of each are in `data/credits.json` and in the page's Photo credits section.
- `samudra_pangandaran_tours.hocon`: the agent network source.
- `runtime/`: a copy of the skill's runtime, unchanged.
- `_headers`: the CORS and Content-Security-Policy headers for a static host.
- `tests/`: unit, property, action, UI and integration tests.
