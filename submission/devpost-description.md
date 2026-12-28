# Pangandaran Hub

**One trip, planned across independent local businesses that keep their own data, with every
fee shown and commission kept out of the ranking.**

Try it: **https://pangandaran-hub.vercel.app/**. Press **Run complete demo — no API key**.
No account, key or model is needed.

## The problem

Small tourism businesses in places like Pangandaran, West Java, usually reach travelers through
large platforms. Those platforms hold the listings, rank them with rules nobody outside can
see, and take a commission that can quietly shape what travelers are shown. A guesthouse, a
tour operator and a home snack producer cannot easily be planned together as one trip unless
they all join the same marketplace.

## What Pangandaran Hub does

Pangandaran Hub is a trip concierge that owns no business data. It asks three independent
businesses, each running its own open agentic website, for what they own:

- **Teras Laut Guesthouse** (rooms and availability), at its own address
- **Samudra Pangandaran Tours** (routes, safety rules, tour prices), at its own address
- **Pesisir Karya UMKM Collective** (local snacks and crafts, stock, pickup reservations), at
  its own address

All three businesses, and Pangandaran Hub itself, are fictional, and their data is synthetic.

The visitor approves each business separately before it is contacted. Each business receives
only the fields it needs, never a name, a key or another business's reply. The hub then
combines the answers into one package:

- **Independent ownership.** Each business publishes its own agent network, its own data and
  its own actions on its own site. The hub copies no catalogue. A business could serve any
  other agentic website the same way.
- **Transparent incentives.** Offers are scored on availability, budget, route, preferences and
  accessibility, and each card shows its score breakdown. Commission is calculated after
  ranking and is never a ranking input; a property test checks that any change in commission
  leaves the ranking unchanged. The Money tab shows the traveler total, the hub's coordination
  fee and each business's commission and net amount.
- **Local economic participation.** The gift step routes a small producer collective into the
  trip. It picks peanut-free, non-fragile products within budget and a pickup counter that is
  open and near the last stop of the day's tour.

## What the demo shows

1. **Zero-key start.** Instant Demo uses a scripted local model that drives the real agent
   networks and the real code of all four sites. It is labelled as scripted, and the Data tab
   shows that only the four site addresses were contacted.
2. **Separate consent** for each business, with the exact fields it will receive.
3. **Safety by the business that owns the rules.** On the high-tide day, Samudra's own safety
   check swaps a water activity for a land stop and says why (tide level at or above the limit).
4. **Route-aware gift pickup** at a counter near the last stop, open at that time.
5. **Every fee shown.** Traveler total Rp 1.520.000, of which the hub's fee is Rp 25.000.
   Commissions of 5%, 7% and 3% come out of the businesses' amounts; the hub earns Rp 102.850.
6. **An honest outcome when a reply is lost.** The gift pickup is confirmed in Pesisir Karya's
   own window, where the visitor types the pickup name; the hub never sees it. The demo then
   simulates losing the reply after the order is saved. The hub records the outcome as
   **unknown**, does not send the order again, and settles it with a status read in Pesisir's
   window: proposed → unknown → reconciled, one write.

## How it uses the open agentic web

- Four public sites, each with `agent-manifest.json`, a published network, `links.json` and an
  action bridge, all passing the challenge's conformance check ([`conformance/check_site.mjs`](https://github.com/ArdiaNova/pangandaran-hub/blob/main/conformance/check_site.mjs)).
- The hub's manifest uses a **closed peer policy** that allows exactly the three business
  addresses. A peer that redirects is refused.
- Businesses expose actions through their bridges only to the hub's exact address. Writes run
  in the business's own top-level window; the irreversible reservation confirms there.
- **Live AI mode** works with any OpenAI-compatible provider and a tool-capable model. The key
  stays in the browser and goes only to that provider, never to a business.

## Shared with the community

- **[Partner Kit](https://github.com/ArdiaNova/pangandaran-hub/tree/main/packages/ardianova-partner-kit)**: JSON Schemas for business, offer,
  availability, quote, commission, reservation, receipt and provenance records, a
  dependency-free validator, examples for all three business types, and four documented ways
  for a business to join (its own site, a labelled managed bundle, a file import, or an
  authorized connector).
- **[Outcome Ledger](https://github.com/ArdiaNova/pangandaran-hub/blob/main/examples/pesisir_karya_umkm/docs/outcome-ledger.md)**: a small state
  machine for irreversible actions whose reply can be lost, with published test vectors.

## Implemented, simulated and future

| | |
| --- | --- |
| **Implemented** | Four independently hosted sites and networks; per-business consent; minimal field sharing; closed peer policy and redirect refusal; visible ranking with commission excluded; fee and commission disclosure; safety swaps; route-aware pickup; Pesisir's own confirmation window; idempotent orders and unknown-outcome reconciliation; scripted Instant Demo; Live AI with your own provider; Partner Kit and Outcome Ledger. About 200 unit, property and browser tests. |
| **Simulated** | All businesses, prices, availability, tide conditions, stock, commissions and reservations. Orders are stored in the visitor's browser, not on a server. No payment is taken. |
| **Future** | Real businesses joining with permission; server-side orders; CSV import; authorized connectors to booking systems; Bahasa Indonesia labels. We have not yet interviewed local business owners, so the commercial terms are assumptions. |

## Built with

Plain JavaScript, HTML and CSS; the challenge's reference browser runtime; Node.js test runner
and fast-check; headless Chromium for browser tests; Vercel static hosting.

Code: https://github.com/ArdiaNova/pangandaran-hub (Apache-2.0).

## Credits

Header photo of Pangandaran beach: "Pantai Pangandaran.jpg" by Hahnsaja, CC BY-SA 4.0, via
[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Pantai_Pangandaran.jpg). Other
photos on the business sites are credited on each site's policies page.
