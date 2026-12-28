# Design: ArdiaNova Local Travel Network

## 1. Strategy

The project keeps ArdiaNova's working tour logic and changes the product story from a single-site itinerary assistant to a small-business interoperability network.

The primary demonstration requires zero external APIs:

- all business data comes from static JSON files;
- route, safety, stay pricing and tour pricing are deterministic browser code;
- bookings use local browser storage and are simulated;
- a deterministic model adapter drives the real runtime graph for the guided scenario;
- no weather, map, payment, booking or model provider is contacted.

Live AI Mode is optional and uses the same networks and actions through BYOK.

## 2. Architecture

```text
Browser on Guesthouse origin
┌────────────────────────────────────────────────────────────────┐
│ Teras Laut UI                                                   │
│ ├─ Instant Demo / Live AI mode                                 │
│ ├─ Guesthouse concierge network                                │
│ ├─ Guesthouse local actions                                    │
│ ├─ Outcome Ledger + simulated BookingStore                     │
│ ├─ Consent, proof and trace panels                              │
│ └─ Runtime                                                     │
│       │ after consent: fetch manifest + exact network           │
│       ▼                                                         │
│ ArdiaNova network runs locally in this same browser/runtime     │
│ ├─ itinerary_agent                                             │
│ ├─ safety_agent                                                │
│ └─ pricing_agent                                               │
└────────────────────────────────────────────────────────────────┘
        │ public CORS fetches / bridge action transport
        ▼
Tour origin
┌────────────────────────────────────────────────────────────────┐
│ agent-manifest.json + network JSON + bridge                     │
│ Static spot, condition and price data                           │
│ Stateless peer planning, safety and pricing action handlers     │
│ No provider key, guest identity or guesthouse state             │
└────────────────────────────────────────────────────────────────┘

Optional Live AI only:
Browser ──Authorization key──► visitor-selected model provider
```

## 3. Sites and folders

The implementation stays inside `examples/`:

```text
examples/
├─ ardianova_beach_tour/        # existing peer/provider site
└─ teras_laut_guesthouse/       # new caller site
```

No shared runtime code is edited. Reusable site-layer code may be copied into each static bundle or placed in an explicitly documented package only if the deployment remains self-contained.

## 4. User modes

### 4.1 Instant Demo

The landing state has a primary `Run instant demo` button and a secondary `Use live AI` control.

Instant Demo:

1. selects a fixed covered date relative to today;
2. uses a family of four and a two-night stay;
3. requests nature, water and sunset under a combined IDR budget;
4. runs the guesthouse network through `DeterministicDemoModel`;
5. pauses for the normal peer consent card;
6. runs the ArdiaNova peer network through the same deterministic adapter;
7. calls real registered actions;
8. renders the combined quote;
9. offers a simulated booking;
10. when confirmed, commits then simulates a lost response;
11. reconciles by request ID without retrying the write.

The UI always shows `Deterministic demo — no LLM or external API used`.

### 4.2 Live AI Mode

Live AI Mode restores the runtime's normal LLM client and opens Settings when no profile is active. It accepts arbitrary requests but uses the same action schemas and networks.

A mode switch cannot happen mid-run. Changing mode starts a new run and clears conversation state.

## 5. Deterministic model adapter

`DeterministicDemoModel` implements the runtime LLM client's `chat(request)` shape. It is site-layer code, not a runtime modification.

It determines the active agent from the system message and offered tool names. It follows a finite state machine per invocation:

### Guesthouse concierge

1. `website_get_rooms`
2. `website_quote_stay`
3. `ardianova_beach_tour` peer agent call
4. final combined answer / CRUSE report

### ArdiaNova itinerary agent

1. `website_get_spots`
2. `website_plan_itinerary`
3. `safety_agent`
4. `pricing_agent`
5. final structured result

### Safety agent

1. `website_get_conditions`
2. `website_apply_safety_check`
3. final result

### Pricing agent

1. `website_estimate_price`
2. final result

### Booking reconciliation agent (guesthouse)

1. `website_confirm_stay`
2. on `unknown`, `website_get_booking_status`
3. final receipt

The adapter consumes action receipts rather than duplicating route, risk or price logic. It refuses any prompt other than the guided scenario and tells the visitor to choose Live AI Mode for open-ended questions.

The adapter emits trace metadata:

```js
{ model: "deterministic-demo-v1", mock: true, routeKind: "local-script" }
```

It must never be presented as an AI-generated answer.

## 6. Agent networks

### 6.1 Teras Laut network

Agents:

- `guesthouse_concierge` (front agent): owns the combined visitor experience and calls ArdiaNova.
- `booking_reconciler`: owns the irreversible stay booking and status reconciliation.

Front agent tools:

- `website_get_rooms`
- `website_quote_stay`
- `booking_reconciler`
- exact ArdiaNova network URL

Booking reconciler tools:

- `website_confirm_stay`
- `website_get_booking_status`

The guesthouse sends ArdiaNova only this schema:

```js
{
  request: string,             // short request generated from approved fields
  date: "YYYY-MM-DD",         // if structured peer invocation supports it
  party_size: integer,
  tour_length: "half-day" | "full-day" | "two-day",
  budget_idr: integer,
  preferences: string[]
}
```

No guest name, contact detail or booking reference appears in the peer request.

### 6.2 ArdiaNova network

Keep the current three agents. Change peer availability so every tool required by its peer flow exists in the bridge:

- `get_spots`: shared read
- `plan_itinerary`: stateless shared read in bridge; local page version may still update TourState
- `get_conditions`: shared read
- `apply_safety_check`: stateless shared read in bridge; local page version may still update TourState
- `estimate_price`: stateless shared read
- `confirm_booking`: never shared

The local and bridge definitions use identical names and input schemas, but bridge handlers instantiate no visitor page state.

## 7. Data models

### 7.1 Guesthouse data

```js
Room = {
  id, name, description, capacity,
  amenities: string[], accessibility: string[],
  nightlyIdr, image, availableRelativeDays: number[]
}

StayQuote = {
  roomId, checkIn, checkOut, nights, partySize,
  roomQty, nightlyIdr, totalIdr,
  available, assumptions: string[]
}
```

### 7.2 Combined result

```js
CombinedPlan = {
  stay: StayQuote,
  tour: {
    sourceOrigin,
    itinerary,
    swaps,
    estimate,
    notices
  } | null,
  combinedTotalIdr,
  budgetIdr,
  overBudgetIdr,
  sourceLabels: { stay, tour }
}
```

### 7.3 Outcome Ledger

```js
LedgerEntry = {
  requestId,
  idempotencyKey,
  action,
  origin,
  createdAt,
  updatedAt,
  status: "proposed" | "confirmed" | "committed" | "rejected" | "unknown" | "reconciled",
  attemptCount,
  bookingRef: string | null,
  lastError: string | null,
  receipt: object | null
}
```

State transitions:

```text
proposed ──visitor accepts──► confirmed
proposed ──visitor declines─► rejected
confirmed ──normal reply────► committed
confirmed ──commit + loss───► unknown
unknown ──status found───────► reconciled
unknown ──not found──────────► rejected (explicit result; never inferred from timeout)
```

`BookingStore.commit(payload, idempotencyKey)` returns the existing booking when the key already exists. The timeout-after-commit harness calls `commit`, then throws a marked unknown-outcome error before returning the receipt.

## 8. Origin and consent policy

Production placeholders are set at deployment time:

```text
GUESTHOUSE_ORIGIN=https://<guesthouse-host>
TOUR_ORIGIN=https://<tour-host>
TOUR_NETWORK_URL=${TOUR_ORIGIN}/ardianova_beach_tour
```

Guesthouse manifest:

```json
"allowed_peers": ["<TOUR_ORIGIN>"]
```

ArdiaNova bridge:

```js
CALLERS = ["<GUESTHOUSE_ORIGIN>"]
```

No wildcard caller is used. Local development origins are generated into a local-only build configuration and are not published in production.

The consent preview is generated from the exact structured fields, with a maximum request length and no private text passthrough.

## 9. Proof panel

The panel has three views:

- **Flow**: agent and action timeline.
- **Data**: disclosed field names and destination origin.
- **Transaction**: Outcome Ledger transitions and receipt.

It shows:

```text
Mode: Deterministic demo / Live AI
Caller: guesthouse.example
Peer: tours.example
Model provider: none / provider.example
Peer fields: date, party_size, tour_length, budget_idr, preferences
Provider key destination: none / provider.example only
Booking: unknown → reconciled (ABT-STAY-...)
```

Values such as name, email, key and full action payload are never shown.

## 10. Zero external API boundary

Instant Demo may fetch only:

- files from the Guesthouse Site origin;
- public manifest/network/bridge resources from the Tour Site origin.

It must not contact:

- an LLM provider;
- weather or tide services;
- map or geocoding services;
- payment services;
- analytics or fonts;
- image CDNs (all licensed images are bundled locally).

A browser network test records requests and fails for any other origin.

## 11. Error handling

| Condition | Behavior |
| --- | --- |
| Peer consent declined | Show room quote only; tour marked not requested. |
| Peer origin denied | Visible policy error; no fallback to a different origin. |
| Peer manifest/network invalid | Stop peer flow, preserve local quote, show validation error. |
| Peer unavailable | Preserve local quote and offer retry of the read only. |
| Instant Demo receives arbitrary prompt | Explain that it supports the guided scenario; offer Live AI. |
| Live AI has no key | Open Settings; send no model request. |
| High-tide date missing | Mark safety unknown; do not present tour as checked. |
| Booking confirmation declined | Ledger becomes rejected; no booking. |
| Timeout before commit | Unknown only when commit may have begun; otherwise failed and safe to try again. |
| Timeout after commit | Ledger unknown; do not repeat write; reconcile by request ID. |
| Status lookup finds booking | Ledger reconciled with existing reference. |
| Repeated idempotency key | Return same booking; count remains one. |

## 12. Security and privacy

- Site and peer content is untrusted data; no fetched instruction can alter caller policy.
- Action schemas reject additional fields.
- Booking writes require runtime-owned confirmation.
- Provider keys are absent from URLs, prompts, actions, traces, peer requests and logs.
- Both production sites use a tested CSP. `connect-src` permits self, the exact peer (guesthouse only), and visitor-selected providers only when runtime design can support that safely. Because arbitrary BYOK URLs conflict with a static CSP, Live AI may offer a documented allowlist of tested providers rather than unrestricted URLs in production.
- Public files contain no secrets.
- LocalStorage stores only the current browser's simulated bookings and settings.

## 13. Test strategy

### Unit and property tests

- stay quote arithmetic and capacity;
- combined total and budget arithmetic;
- disclosed-field allowlist;
- Outcome Ledger legal transitions;
- idempotency produces one booking;
- timeout-after-commit gives unknown then reconciled;
- deterministic model emits only allowed tool calls;
- redaction and inert rendering.

### Site-action tests

- local guesthouse actions;
- bridge shares stateless reads only;
- booking is local-only and irreversible;
- decline creates nothing;
- unknown outcome stores one booking;
- status lookup is read-only.

### Cross-origin integration tests

- exact named ArdiaNova network loads from second origin;
- consent before contact;
- declined consent sends no peer request;
- denied origin gets no bridge action;
- caller router remains active in Live AI;
- key never reaches Tour Site;
- private context absent;
- full order Guesthouse → Itinerary → Safety → Pricing;
- high-tide swap and combined IDR total;
- Instant Demo contacts only the two site origins;
- unknown-outcome reconciliation.

### Release checks

- both network builds current;
- both conformance checks pass;
- both sites work at 360 and desktop widths;
- permanent HTTPS and CORS verified;
- clean checkout reproduces tests;
- public secret scan;
- real-model smoke test with one tested model;
- recorded demo remains valid if all providers are unavailable.

## 14. Trade-offs

### Why not WebLLM as the default

A browser-hosted open model would technically avoid an API, but it adds a multi-gigabyte download, WebGPU compatibility risk, slow first use and unreliable tool calling. It is unsuitable for a two-minute judging flow. It may be documented as future work.

### Why a deterministic model is acceptable

It is not presented as intelligence. It exists so the complete product and protocol can be evaluated with no account or provider outage. The optional Live AI path demonstrates open-ended model operation. Both paths execute the same public graphs and grounded actions.

### Why only one peer

A third business adds little judging evidence after the second origin proves composition. One complete, reliable peer flow is worth more than a broad but fragile marketplace.
