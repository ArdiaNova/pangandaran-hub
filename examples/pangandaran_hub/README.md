# Pangandaran Hub

A fictional demonstration of the open agentic web. The visitor's browser asks three independent
Pangandaran businesses for what they own (a guesthouse, a tour operator and a producer
collective), ranks the answers by rules the visitor can read, and shows every fee. Pangandaran Hub
holds none of the businesses' data.

Everything is simulated: the businesses, rooms, tours, products, prices, availability,
conditions, commissions and reservations. No payment is taken and nothing is booked.

## The four sites

| Site | Local origin | Folder |
| --- | --- | --- |
| Pangandaran Hub (this site) | `http://127.0.0.1:8090` | `examples/pangandaran_hub` |
| Teras Laut Guesthouse | `http://127.0.0.1:8091` | `examples/teras_laut_guesthouse` |
| Samudra Pangandaran Tours | `http://127.0.0.1:8092` | `examples/samudra_pangandaran_tours` |
| Pesisir Karya UMKM Collective | `http://127.0.0.1:8093` | `examples/pesisir_karya_umkm` |

Each site publishes its own `agent-manifest.json`, network file and actions. The concierge
asks for one named network per business, only after the visitor approves that business.

## Run it

From the repository root, with Node 22. First switch the sites to their local addresses with
`node examples/pangandaran_hub/tools/set-origins.mjs dev` (see "Live deployment" below).

```shell
node skills/agentify-website/scripts/serve_site.mjs examples/pangandaran_hub --host 127.0.0.1 --port 8090 &
node skills/agentify-website/scripts/serve_site.mjs examples/teras_laut_guesthouse --host 127.0.0.1 --port 8091 &
node skills/agentify-website/scripts/serve_site.mjs examples/samudra_pangandaran_tours --host 127.0.0.1 --port 8092 &
node skills/agentify-website/scripts/serve_site.mjs examples/pesisir_karya_umkm --host 127.0.0.1 --port 8093 &
```

Open `http://127.0.0.1:8090/` and press **Run complete demo**.

## Live deployment

| Site | Address |
| --- | --- |
| Pangandaran Hub | https://pangandaran-hub.vercel.app |
| Teras Laut Guesthouse | https://teraslautguesthouse.vercel.app |
| Samudra Pangandaran Tours | https://samudrapangandarantours.vercel.app |
| Pesisir Karya UMKM Collective | https://pesisirkaryaumkm.vercel.app |

Each is a separate Vercel project built from this repository, with its site folder as the Root
Directory, framework "Other" and no build command. `vercel.json` in each folder sends the same
headers as `_headers`; a test keeps them in step.

The sites only accept each other at these exact addresses, listed in `origins.json`. Switch every
site between local and production addresses, and rebuild the generated files, with:

```shell
node tools/set-origins.mjs dev    # before local testing
node tools/set-origins.mjs prod   # before committing
```

## Implemented, simulated and future

- **Implemented:** four independently hosted sites and networks; separate consent per business;
  minimal field sharing; closed peer policy and redirect refusal; visible ranking with commission
  excluded; fee and commission disclosure; safety swaps; route-aware pickup; Pesisir's own
  confirmation window; idempotent orders and unknown-outcome reconciliation; the scripted
  Instant Demo; Live AI with your own provider; the Partner Kit and the Outcome Ledger.
- **Simulated:** every business, price, availability record, tide condition, stock count,
  commission and reservation. Orders are kept in the visitor's browser, not on a server. No
  payment is taken.
- **Future:** real businesses joining with permission, server-side orders, CSV import,
  authorized connectors to booking systems, Bahasa Indonesia labels. No local business owners
  have been interviewed yet, so the commercial terms are assumptions.

## Two modes

- **Instant Demo.** A scripted local model drives the real agent networks and the real action
  code of all four sites. It uses no language model and no external API, and every answer is
  labelled as scripted. The page can contact only the four site origins; anything else is
  blocked and counted in the Data tab.
- **Live AI.** You supply an OpenAI-compatible provider URL, a model that supports tool calling,
  and your key in **Model settings**. The key stays in your browser and goes only to that
  provider. No business receives it.

## What each business receives

Only the fields it needs, listed in `js/requests.js`: dates, party size, budgets and the
preferences that apply to it. Never a name, email, phone, key, another business's reply or the
conversation. A peer that redirects a request is refused.

## Ranking and money

Offers are ranked on availability, budget, route, preferences and accessibility. Commission is
calculated after ranking and never changes the order; a property test enforces this. The
Money tab shows the traveler total, Pangandaran Hub's coordination fee and each commission.

## Tests

```shell
cd examples/pangandaran_hub
npm install
npm test            # unit and property tests
```

Browser checks need Node 22, Chrome or Chromium (set `CHROME` if it is not found) and the four
sites running:

```shell
node tests/browser/run-demo.mjs               # prints the whole demo, including a lost-reply reservation
node tests/browser/check-ui.mjs               # asserts consent, origins, tabs, money and 360 px layout
node tests/browser/check-redirect.mjs         # a redirecting peer is refused
node tests/browser/check-provider-errors.mjs  # no key, 401, 404 and offline guidance
node tests/browser/run-live.mjs 5             # Live AI runs; needs ~/.config/ardianova/llm.env
```

`run-live.mjs` reads `LLM_BASE_URL`, `LLM_MODEL` and `LLM_API_KEY` from
`~/.config/ardianova/llm.env`, outside the repository. The provider must allow browser requests
(CORS) from `http://127.0.0.1:8090`.

## Files

- `js/`: pure logic (package composition, ranking, economics, requests) and the page's views.
- `site-actions.js`: the page's registered actions.
- `pangandaran_hub.hocon`: the agent network source. Rebuild generated files with
  `node ../../skills/agentify-website/scripts/build_network.mjs pangandaran_hub.hocon --manifest agent-manifest.json`.
- `runtime/`: the unchanged agent runtime, byte-identical to the skill copy (a test checks this).
- `data/economics.json`: the fictional fee and commission fixtures.
- `data/credits.json`: photo credit.

## Licence and credits

Code is Apache-2.0 (see `LICENSE`). The header photo, "Pantai Pangandaran.jpg" by Hahnsaja, is
CC BY-SA 4.0 from Wikimedia Commons, resized. Source and licence are in `data/credits.json` and
on the policies page.

The business-facing data contract and validator are in `packages/ardianova-partner-kit`.
