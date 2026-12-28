# Design: ArdiaNova Open Local Commerce Network

## 1. Product architecture

```text
                           Visitor browser
┌───────────────────────────────────────────────────────────────────────┐
│ ArdiaNova Local Concierge origin                                     │
│                                                                       │
│ Travel Concierge → Package Composer → Transaction Coordinator         │
│         │                │                    │                       │
│         ├── consent ─────┼──────────────► Teras Laut Guesthouse      │
│         ├── consent ─────┼──────────────► Samudra Tours              │
│         └── consent ─────┼──────────────► Pesisir Karya UMKM         │
│                          │                                            │
│              deterministic ranking + fee disclosure                  │
│                          │                                            │
│              combined package + proof panel                          │
└───────────────────────────────────────────────────────────────────────┘

Instant Demo: no provider; deterministic browser model drives real graphs.
Live AI: visitor key goes from this browser only to selected provider.
```

The sites are self-contained static bundles:

```text
examples/
├─ pangandaran_hub/
├─ teras_laut_guesthouse/
├─ samudra_pangandaran_tours/
└─ pesisir_karya_umkm/

packages/
└─ ardianova-partner-kit/   # schemas, validator, examples, test vectors
```

The existing `examples/ardianova_beach_tour/` remains untouched as a tested migration source until Samudra passes all equivalent tests. It is not a production peer in the final demo.

## 2. Zero-API and Live AI modes

### Instant Demo

`DeterministicDemoModel` implements the runtime model `chat(request)` contract in site-layer code. It follows fixed per-agent state machines, consumes action receipts and emits only the next valid tool call or final presentation. It does not calculate business facts.

Fixed scenario:

```text
Family of four
Two nights
Covered high-tide date
Nature + sunset + one water activity
Combined budget: synthetic fixed IDR amount
Gift budget: synthetic fixed IDR amount
No listed peanuts
Minimum shelf life: 7 days
Avoid fragile gifts
```

The model drives:

```text
ArdiaNova Travel Concierge
  → Teras Laut network
  → Samudra network
      → Itinerary
      → Safety Check
      → Pricing
  → Pesisir Karya network
      → Gift Advisor
      → route-aware bundle
  → Package Composer
  → final package
  → optional Pesisir reservation
      → timeout after commit
      → status reconciliation
```

Only the four site origins may receive requests. A network guard records every browser request and fails the demo if another origin is contacted.

### Live AI

The runtime uses normal BYOK. Production offers a tested provider allowlist so CSP remains meaningful. The same networks/actions run in both modes. Mode changes reset the active run.

## 3. Agent networks

### ArdiaNova

- `travel_concierge` (front): gathers constraints and calls peers.
- `package_composer`: combines peer results and calls deterministic ranking/fee actions.
- `transaction_coordinator`: initiates an explicitly selected peer reservation and resolves unknown outcomes.

Local actions:

- `compose_package`
- `rank_options`
- `calculate_fees`
- `get_disclosure_report`

Peer tools: exact URLs for Teras Laut, Samudra and Pesisir Karya.

### Teras Laut

- `stay_advisor` (front)

Bridge reads:

- `get_rooms`
- `check_availability`
- `quote_stay`

No write in the primary demo.

### Samudra Tours

Keep the mature three-agent architecture:

- `itinerary_agent` (front)
- `safety_agent`
- `pricing_agent`

Bridge reads:

- `get_spots`
- `plan_itinerary`
- `get_conditions`
- `apply_safety_check`
- `estimate_price`

All bridge variants are stateless. Booking is never shared.

### Pesisir Karya

- `gift_advisor` (front): catalogue, filtering, route pickup and bundle quote.
- `order_reconciler`: reservation and read-only status reconciliation.

Bridge reads:

- `get_products`
- `recommend_bundle`
- `quote_bundle`

Cross-site write:

- `reserve_pickup`, executed in a Pesisir-owned window with confirmation.
- `get_order_status`, read-only.

## 4. Core contracts

### Common provenance

```js
Provenance = {
  ownerBusinessId: string,
  sourceType: "demo-fixture" | "business-network" | "managed" | "csv" | "api" | "database",
  sourceUrl: string | null,
  version: string,
  updatedAt: ISODateTime,
  validUntil: ISODateTime | null,
  dataStatus: "synthetic" | "live" | "stale",
  managedBy: "business" | "ardianova",
  verifiedByBusiness: boolean
}
```

### Business profile

```js
BusinessProfile = {
  id, name, type, description, origin,
  fictionalDemo: boolean,
  provenance: Provenance,
  contactPolicy,
  commission: { ratePct, fixedIdr, basis, simulated: boolean }
}
```

### Peer request allowlists

```js
StayRequest = {
  checkIn, checkOut, partySize,
  accessibilityNeeds: string[],
  accommodationBudgetIdr
}

TourRequest = {
  date, partySize, tourLength,
  tourBudgetIdr,
  preferences: string[]
}

GiftRequest = {
  date: "YYYY-MM-DD",
  itinerary: [{ spotId, start, end, day }],
  partySize,
  giftBudgetIdr,
  excludedIngredients: string[],
  listedAllergenPreferences: string[],
  minShelfLifeDays,
  avoidFragile
}
```

No peer request accepts additional properties.

### Option score

```js
ScoreBreakdown = {
  availability: { value, max },
  budget: { value, max },
  route: { value, max },
  preferences: { value, max },
  accessibility: { value, max },
  total: number,
  maxTotal: number,
  commissionUsed: false
}
```

Weights are visitor-visible and deterministic. Commission fields are not inputs to `rankOptions`.

### Combined package

```js
CombinedPackage = {
  stay: { source, quote, score },
  tour: { source, itinerary, swaps, estimate, score },
  gifts: { source, bundle, pickup, quote, score },
  traveler: {
    subtotalIdr,
    coordinationFeeIdr,
    totalIdr,
    budgetIdr,
    overBudgetIdr
  },
  ardianovaRevenue: {
    coordinationFeeIdr,
    commissions: [{ businessId, ratePct, amountIdr }],
    totalIdr
  },
  localBusinessShareIdr,
  disclosure
}
```

Business commission is calculated from the business line but not added to the traveler total a second time.

## 5. Synthetic data

All fixtures include:

```js
{
  fictionalDemo: true,
  dataStatus: "synthetic",
  notice: "Fictional business and simulated data for demonstration."
}
```

Use real Pangandaran place names and generic local-product categories only. Business names, producer names, stock, prices and availability are fictional. Product claims are conservative. `allergens` means listed ingredients only, and the UI warns that absence is not proof of safety.

Images are bundled locally and credits are published.

## 6. Route-aware UMKM recommendation

Product records include:

```js
Product = {
  id, name, producerId, category,
  priceIdr, stock,
  ingredients: string[],
  listedAllergens: string[],
  shelfLifeDays,
  fragile,
  luggageSize: "small" | "medium" | "large",
  pickupLocationIds: string[],
  provenance
}

Pickup = {
  id, name, nearSpotIds: string[],
  opens, closes,
  pickupDurationMin
}
```

`recommendBundle`:

1. removes products exceeding stock;
2. removes products containing excluded ingredients or listed allergens;
3. removes products below minimum shelf life;
4. removes fragile products when requested;
5. finds pickup locations near itinerary spots and open after arrival;
6. finds a bundle within gift budget;
7. optimizes visitor preference score, not commission;
8. returns unmet constraints and the closest safe alternative.

## 7. Transparent commercial model

Demo economics:

- planning is free;
- fixed coordination fee applies only to selected package;
- each peer publishes a simulated success commission;
- every amount is disclosed;
- sponsored placement is absent from the initial implementation.

Tests mutate commission rates while keeping offer facts fixed and assert identical ranking.

The proof panel shows:

```text
Why recommended
What the traveler pays
What each business receives
What ArdiaNova earns
Whether commission affected ranking: No
```

## 8. Outcome Ledger

The reusable state machine is owned by the site performing the write. Pesisir Karya stores orders by idempotency key.

```text
proposed → visitor_confirmed → committed
                           ↘ unknown → reconciled
proposed → declined
```

The timeout-after-commit harness commits exactly once, then throws an unknown-outcome marker before returning. ArdiaNova's transaction coordinator calls the read-only status action; it never retries the write.

Receipt fields:

```js
{
  requestId,
  idempotencyKeyHash,
  businessOrigin,
  status,
  reference,
  amountIdr,
  createdAt,
  reconciledAt
}
```

No name, key or full request is placed in the proof trace.

## 9. Partner Kit

`packages/ardianova-partner-kit/` contains:

```text
schemas/
  provenance.schema.json
  business.schema.json
  accommodation.schema.json
  tour.schema.json
  product.schema.json
  availability.schema.json
  quote.schema.json
  commission.schema.json
  reservation.schema.json
  receipt.schema.json
examples/
  guesthouse/*.json
  tour/*.json
  umkm/*.json
src/
  validate.mjs
  generate-profile.mjs
  freshness.mjs
tests/
README.md
LICENSE
```

The first version validates and converts JSON/CSV to canonical JSON. It does not build a general admin dashboard. A static onboarding page may be added only after the winning demo is complete.

Onboarding modes:

1. **Business-owned**: preferred, business hosts network and actions.
2. **Managed**: ArdiaNova hosts a labelled bundle; business has export/correction/deletion rights.
3. **File import**: business supplies CSV/JSON through the validator.
4. **Authorized connector**: server-side API/database/MCP adapter; credentials never enter browser artifacts.

Website scraping is out of scope except as explicitly authorized future work.

## 10. UI

### ArdiaNova

Sections:

- value proposition;
- one-click Instant Demo;
- optional Live AI settings;
- package constraints summary;
- peer-consent cards from runtime;
- combined stay/tour/gifts result;
- recommendation score breakdown;
- fee and commission disclosure;
- proof panel: Flow, Data, Money, Transaction;
- `For local businesses` Partner Kit section.

### Peer sites

Each peer has a useful direct-facing catalogue and policies page, its synthetic-data notice, its own visual identity and its public agent details.

## 11. Error handling

| Condition | Behavior |
| --- | --- |
| Consent declined | Keep existing package parts and mark peer as not contacted. |
| Peer unavailable/invalid | Show source-specific failure; never invent an offer. |
| Data stale | Exclude from current availability; show stale record separately. |
| No room | Return closest dates/room, clearly unmet. |
| Unknown tour conditions | Tour not safety-checked; package can remain draft only. |
| No gift bundle | Return unmet restrictions; never ignore allergens or budget silently. |
| Provider failure | Live AI stops cleanly; Instant Demo remains available. |
| Write response lost | Unknown; no retry; reconcile via status read. |
| Commission mismatch | Fail package composition and show data-integrity error. |
| Redirected peer | New consent required or refusal. |

## 12. Testing

- Pure property tests: quote arithmetic, route/pickup timing, bundle constraints, score neutrality, commission arithmetic, provenance freshness, idempotency.
- Action tests: schemas, bridge allowlists, local/remote effects, confirmation, unknown outcome.
- Deterministic model tests: allowed tool sequence, receipt consumption, arbitrary-prompt refusal.
- Cross-origin tests: exact network resolution, consent, key isolation, private context, denied origin and redirects.
- Network guard: Instant Demo requests only four origins.
- Conformance: every site and generated network.
- Real model smoke: primary scenario at least five times.
- Accessibility and 360-pixel layout.

## 13. Demo sequence

```text
0:00 Problem: independent local businesses lose discovery/control to central platforms.
0:12 Click zero-key demo; show package request.
0:22 Approve guesthouse consent quickly.
0:30 Approve tour consent; show high-tide safety swap.
0:50 Approve UMKM consent; show route-aware gift pickup.
1:10 Show combined total, score reasons and disclosed commissions.
1:28 Confirm gift pickup; simulate lost reply.
1:38 Reconcile existing order without duplicate.
1:48 Show origins, fields and no-provider Instant Demo proof.
1:55 End: one trip; local businesses stay independent.
```

## 14. Scope constraints

Do not add payments, accounts, transport, restaurants, maps, shipping, live inventory, live weather, real business claims, hidden sponsorship or a fourth peer category. Complete product behavior and submission evidence take priority over breadth.
