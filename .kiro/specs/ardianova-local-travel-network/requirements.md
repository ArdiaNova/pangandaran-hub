# Requirements: ArdiaNova Local Travel Network

## 1. Purpose

ArdiaNova Local Travel Network demonstrates how two independently owned Pangandaran businesses can compose a stay and a safe tour in the visitor's browser without a central marketplace, shared backend, or mandatory model API.

The product has two independently hosted sites:

- **Teras Laut Guesthouse**, the caller site and visitor-facing concierge.
- **ArdiaNova Beach Tour**, the peer site that owns its tour catalogue, planning, safety and pricing capabilities.

The default demonstration requires no LLM API key and no external data API. An optional Live AI mode runs the same published networks through a visitor-selected OpenAI-compatible provider.

All conditions, availability, prices and bookings are fictional or simulated and labelled as such.

## 2. Definitions

- **Instant Demo**: A deterministic browser-local model that drives the real network graphs and registered actions for one guided scenario. It makes no model-provider request and is visibly labelled as scripted.
- **Live AI Mode**: The real agent loop using the visitor's selected provider, model and key.
- **Guesthouse Site**: Teras Laut Guesthouse, hosted on its own HTTPS origin.
- **Tour Site**: ArdiaNova Beach Tour, hosted on a different HTTPS origin.
- **Peer Call**: The Guesthouse Site loading the exact named ArdiaNova network and running it in the caller's browser after consent.
- **Outcome Ledger**: Browser-local transaction state that records a simulated booking from proposal through confirmation, unknown outcome and reconciliation.
- **Unknown Outcome**: A write may have committed, but its reply was lost. The browser must not repeat it blindly.

## 3. Product requirements

### Requirement 1: Complete guesthouse product

**User story:** As a traveler, I want a coherent guesthouse experience, not a protocol test page.

1. The Guesthouse Site SHALL use original Pangandaran branding, data and interface content rather than copied example content.
2. The Guesthouse Site SHALL show at least three fictional room types with occupancy, amenities, accessibility information, nightly price in IDR and simulated availability.
3. The Guesthouse Site SHALL render correctly without the agent runtime.
4. The Guesthouse Site SHALL state that room availability and bookings are simulated and no payment is taken.
5. The Guesthouse Site SHALL provide one primary flow: combine a stay with an ArdiaNova tour.
6. The Guesthouse Site SHALL remain usable at a 360 pixel viewport without horizontal page scrolling.

### Requirement 2: Two independent origins

**User story:** As a judge, I want to see independent businesses compose through the open web.

1. The Guesthouse Site and Tour Site SHALL deploy to separate HTTPS origins.
2. Each site SHALL publish its own `agent-manifest.json`, network definition and unchanged runtime copy.
3. The Guesthouse Site SHALL reference ArdiaNova by its exact public network URL.
4. The Guesthouse manifest SHALL allow only the Tour Site origin as a peer.
5. The Tour Site bridge SHALL allow only the Guesthouse Site origin for the shared reads.
6. An unlisted origin SHALL receive no shared action capability.

### Requirement 3: Zero-API Instant Demo

**User story:** As a judge without a model key, I want to see the full product immediately.

1. The default page SHALL offer an **Instant Demo — no API key** control.
2. Instant Demo SHALL make no request to any LLM provider or external data API.
3. Instant Demo SHALL use the real published network definitions, runtime agent loop and registered site actions.
4. A deterministic browser-local model SHALL select the expected tools and agents for the guided scenario.
5. The interface and trace SHALL label the run `Deterministic demo` and SHALL NOT imply that an LLM generated it.
6. Instant Demo SHALL execute the same route, safety, pricing, peer-consent and Outcome Ledger code used by Live AI Mode.
7. Instant Demo SHALL finish in under 20 seconds on a typical laptop after both sites load.
8. The fixed guided scenario SHALL use a family of four, a covered high-tide date, nature and sunset preferences and an IDR budget.

### Requirement 4: Optional Live AI Mode

**User story:** As a visitor, I want to use my chosen model for open-ended requests.

1. Live AI Mode SHALL remain optional.
2. The visitor SHALL be able to enter a provider URL, model ID and key.
3. The key SHALL remain in the caller browser and be sent only to the selected provider.
4. The peer SHALL inherit the caller's active router and model policy.
5. The Tour Site SHALL NOT receive the visitor's model key.
6. Switching from Instant Demo to Live AI Mode SHALL require an explicit user choice.
7. The same network graphs and action schemas SHALL be used in both modes.
8. The default recommended provider/model SHALL be one verified to support tool calls shortly before submission.

### Requirement 5: Cross-site consent

**User story:** As a visitor, I want to approve what reaches the tour operator.

1. Before the first contact with the Tour Site, the runtime SHALL show a consent card.
2. The card SHALL name the Tour Site origin and ArdiaNova Beach Tour.
3. The card SHALL preview the purpose and exact request fields.
4. Declining SHALL contact no Tour Site resource beyond any public metadata already approved by runtime policy and SHALL return a useful local-only stay result.
5. Approving SHALL permit only the requested peer invocation for the current run unless the visitor explicitly chooses a remembered policy.
6. A redirect to another origin SHALL be refused or require new consent.

### Requirement 6: Minimal disclosure and key isolation

**User story:** As a visitor, I want each business to receive only what it needs.

1. The Guesthouse Site SHALL send only date, party size, tour length, budget and activity preferences to ArdiaNova.
2. Name, email, phone, room booking code, provider key and guesthouse internal state SHALL NOT enter the peer request.
3. Private context SHALL be deny-by-default across the peer boundary.
4. No private-context field SHALL pass to ArdiaNova in the primary scenario.
5. The proof panel SHALL show the field names disclosed to the peer.
6. Automated tests SHALL assert that the provider key reaches only the provider origin in Live AI Mode.

### Requirement 7: Peer-facing ArdiaNova capability

**User story:** As the guesthouse concierge, I want a complete tour answer from ArdiaNova without copying its business logic.

1. A peer invocation SHALL be able to complete the itinerary, safety and pricing flow.
2. ArdiaNova SHALL keep its route, safety and price calculations in its own pure page modules.
3. The peer-facing bridge SHALL expose stateless read variants of planning, safety and pricing.
4. Peer-facing planning and safety reads SHALL not write another visitor's page state.
5. Booking confirmation SHALL never be shared through the bridge.
6. The peer result SHALL include the revised itinerary, swaps, itemized estimate, total IDR, approximate USD and notices.
7. The high-tide scenario SHALL produce at least one water-to-land activity swap with metric, value and threshold.

### Requirement 8: Guesthouse actions and combined plan

**User story:** As a traveler, I want one result that combines room and tour facts.

1. Guesthouse page code SHALL select rooms and calculate stay prices, not the model.
2. Guesthouse actions SHALL include reads for rooms and availability and a pure quote action.
3. The combined result SHALL show room nights, room total, tour line items, combined total and budget status in IDR.
4. The combined result SHALL name every safety swap.
5. The result SHALL identify which facts came from the Guesthouse Site and which came from ArdiaNova.
6. If peer consent is declined or ArdiaNova is unavailable, the Guesthouse Site SHALL show the stay quote and explain that the tour was not added.

### Requirement 9: Outcome Ledger

**User story:** As a visitor, I want a booking request to avoid duplicates when the response is lost.

1. Every simulated guesthouse booking proposal SHALL receive a unique request ID and idempotency key before confirmation.
2. The browser SHALL show the room, dates, party, totals and any tour summary before the irreversible action runs.
3. The action SHALL support a deterministic `timeout after commit` demo case.
4. In that case, the booking SHALL be stored once, but the initial receipt SHALL be reported as `unknown`.
5. The runtime SHALL NOT automatically retry the booking write.
6. A separate read action SHALL reconcile the request ID against the booking store.
7. Reconciliation SHALL change the ledger from `unknown` to `reconciled` and show the existing booking reference.
8. Repeating the same idempotency key SHALL return the existing booking and SHALL NOT create a second booking.
9. The ledger state machine SHALL be implemented as a reusable, documented module with no tourism-specific assumptions.
10. The no-failure path SHALL also be testable.

### Requirement 10: Observable trust proof

**User story:** As a judge, I want visible evidence of what happened and where data went.

1. A collapsible proof panel SHALL show the caller origin, peer origin and selected model-provider origin.
2. It SHALL show agent order, action calls, consent decision, disclosed field names and Outcome Ledger state.
3. It SHALL label Instant Demo model steps as deterministic.
4. It SHALL never display a provider key or private value.
5. Failures, denied origins, malformed peer networks and unknown outcomes SHALL appear as failures rather than success.
6. The trace SHALL make the order Guesthouse Concierge → ArdiaNova Itinerary → Safety Check → Pricing visible.

### Requirement 11: Design and accessibility

**User story:** As a visitor, I want a polished product that is easy to understand.

1. Both sites SHALL have coherent but distinct visual identities.
2. Both sites SHALL use real-place photos only when the licence and attribution permit use.
3. Every photo SHALL have useful alternative text and visible or linked attribution.
4. Body text SHALL meet WCAG AA contrast.
5. Interactive controls SHALL be keyboard operable with visible focus.
6. Consent, confirmation and settings dialogs SHALL trap focus, close on Escape and return focus.
7. The key product flow SHALL require no more than one prompt or one Instant Demo button.
8. Error and empty states SHALL be written for travelers, not protocol implementers.

### Requirement 12: Public hosting and conformance

**User story:** As a judge, I want stable sites that remain available throughout judging.

1. Both sites SHALL use permanent HTTPS URLs rather than temporary tunnels.
2. Both sites SHALL remain free and publicly accessible through the end of the judging period.
3. Public manifests and network files SHALL send `Access-Control-Allow-Origin: *`.
4. Both sites SHALL pass the repository conformance checker.
5. Generated network and discovery files SHALL pass `build_network.mjs --check`.
6. No public file SHALL contain a provider key, token or private booking data.
7. Production sites SHALL send a tested Content Security Policy compatible with selected provider URLs and peer composition.

### Requirement 13: Community contribution

**User story:** As another builder, I want to reuse the safe transaction mechanism.

1. The Outcome Ledger SHALL be documented separately from the tourism demo.
2. The repository SHALL include a minimal usage example and deterministic test vectors.
3. The repository SHALL explain unknown outcomes, idempotency and reconciliation in plain language.
4. The repository SHALL be public under an explicit open-source licence.
5. The Devpost description SHALL link to the reusable module and explain what was contributed.

### Requirement 14: Submission evidence

**User story:** As a judge with limited time, I want to understand and verify the project quickly.

1. The repository SHALL include a reproducible local run guide for both origins.
2. A scripted end-to-end test SHALL cover the exact demo scenario.
3. A real-model smoke test SHALL be run before recording, but the recorded demo SHALL not depend on provider availability.
4. The submission SHALL include at least one desktop and one mobile screenshot.
5. The demonstration video SHALL be no longer than 1 minute 55 seconds.
6. The video SHALL show the product in a browser and include the entrant's own spoken explanation.
7. The video SHALL show consent, peer execution, the high-tide swap, combined total and unknown-outcome reconciliation.
8. No unlicensed music, image or third-party trademark SHALL appear in the video.
