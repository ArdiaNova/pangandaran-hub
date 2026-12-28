# Requirements: ArdiaNova Open Local Commerce Network

## Purpose

ArdiaNova is a visitor-facing local travel concierge that connects travelers with independently owned Pangandaran businesses. It does not own the businesses' rooms, tours, products, availability or reservations. Each business remains the source of truth and exposes a narrow agent network from its own site.

The competition demo uses four separately deployable static sites:

1. **ArdiaNova Local Concierge** — package coordinator, transparent ranking and fee disclosure.
2. **Teras Laut Guesthouse** — fictional accommodation peer.
3. **Samudra Pangandaran Tours** — fictional tour peer built from the existing ArdiaNova tour logic.
4. **Pesisir Karya UMKM Collective** — fictional local gifts/snacks peer with route-aware pickup and simulated reservation.

All business records, prices, stock, availability and reservations are synthetic and prominently labelled. Instant Demo requires no model API or external data API. Live AI is optional BYOK.

## Requirement 1: ArdiaNova is a coordinator, not the source of business facts

1. ArdiaNova SHALL obtain room, tour and product facts from the owning peer's action results.
2. ArdiaNova SHALL NOT duplicate peer catalogues in its own network instructions.
3. ArdiaNova page code SHALL combine quotes, calculate package totals, rank options and calculate fees.
4. Every displayed offer SHALL name its source business and source origin.
5. ArdiaNova SHALL preserve a useful partial package when a peer is declined, unavailable or invalid.
6. ArdiaNova SHALL NOT claim to complete payment or create real reservations.

## Requirement 2: Independent peer sites and origin policy

1. The final demo SHALL use separate permanent HTTPS origins for ArdiaNova and each of the three peers.
2. Each site SHALL publish its own manifest, network definition, runtime and public action bridge where needed.
3. ArdiaNova SHALL reference every peer by exact named-network URL.
4. ArdiaNova's manifest SHALL allow only the three peer origins.
5. Each peer bridge SHALL allow only ArdiaNova's origin in production.
6. No production bridge SHALL use wildcard caller access.
7. Unlisted or redirected origins SHALL fail visibly and receive no capability.
8. All public manifests and network definitions SHALL send CORS headers required by the specification.

## Requirement 3: Zero-API Instant Demo

1. The primary call to action SHALL be `Run complete demo — no API key`.
2. Instant Demo SHALL contact only the four static site origins.
3. Instant Demo SHALL make no model-provider, weather, map, payment, analytics, font-CDN or other external API request.
4. A deterministic browser-local model adapter SHALL drive the real published agent graphs and registered actions for one fixed scenario.
5. The UI and trace SHALL label all deterministic model steps as `Scripted local demo — no LLM used`.
6. Instant Demo SHALL use the same business data, calculations, peer policies, actions, consent and transaction code as Live AI Mode.
7. Instant Demo SHALL complete within 20 seconds after assets load on a typical laptop.
8. Arbitrary prompts in Instant Demo SHALL be refused with an invitation to switch to Live AI Mode.

## Requirement 4: Optional Live AI Mode

1. Live AI Mode SHALL be optional and clearly separated from Instant Demo.
2. The visitor SHALL be able to select a tested provider URL, model ID and key.
3. The provider key SHALL remain in the caller browser and be sent only to the selected provider.
4. Loaded peers SHALL inherit ArdiaNova's active router and model policy.
5. No peer SHALL receive the key, replace the router or add a provider destination.
6. Switching modes SHALL clear the active run and require an explicit visitor action.
7. At least one current tool-capable model SHALL complete the primary scenario repeatedly before submission.

## Requirement 5: Synthetic demo data and provenance

1. Fictional businesses SHALL use original names and SHALL NOT imply affiliation with a real operator.
2. Every business page SHALL state that the business, prices, stock, availability and reservations are synthetic demo data.
3. Every business record SHALL include owner identity, source type, version, update time, validity status and management mode.
4. The data status SHALL be one of `synthetic`, `live`, or `stale`.
5. Expired live data SHALL be marked stale and SHALL NOT be presented as currently available.
6. Real location names and generic product categories MAY be used as facts, but factual safety or certification claims SHALL cite an authorized source.
7. Photos SHALL be original or freely licensed with visible attribution.
8. No synthetic record SHALL claim certification, allergen safety, halal status, accessibility or partnership without evidence.

## Requirement 6: Teras Laut Guesthouse peer

1. The peer SHALL expose at least three room types with capacity, amenities, accessibility, nightly IDR price and relative-day availability.
2. Page code SHALL calculate room quantity, nights, availability and stay total.
3. The peer SHALL expose stateless reads for room catalogue, availability and stay quote.
4. The primary demo SHALL not book the room; it SHALL present an indicative simulated quote.
5. The guesthouse interface SHALL remain useful without its runtime.

## Requirement 7: Samudra Pangandaran Tours peer

1. The current deterministic route, safety and pricing logic SHALL be preserved in an independently branded tour peer.
2. The peer SHALL expose a complete stateless itinerary → safety → pricing flow to ArdiaNova.
3. Route order, safety thresholds and price arithmetic SHALL remain page-code decisions.
4. The fixed demo date SHALL be covered by a high-tide reading and SHALL produce at least one water-to-land swap.
5. The peer result SHALL include revised itinerary, swaps, metric/value/threshold reasons, itemized estimate, total IDR and notices.
6. Tour booking SHALL not be part of the primary cross-site demo.

## Requirement 8: Pesisir Karya UMKM peer

1. The peer SHALL expose six to eight synthetic products from fictional local micro or small producers.
2. Product data SHALL include price, stock, ingredients, listed allergens, shelf life, fragility, luggage size, pickup locations and pickup hours.
3. The peer SHALL compute gift-bundle recommendations in page code from visitor constraints and the revised itinerary.
4. A recommended pickup SHALL be near a planned spot and open at the planned time.
5. The fixed demo SHALL request a gift budget, no listed peanuts, minimum shelf life and route-compatible pickup.
6. The peer SHALL own the simulated pickup reservation and order status.
7. The peer SHALL never state that absence from its allergen list proves medical safety.

## Requirement 9: Consent and minimal disclosure

1. ArdiaNova SHALL request consent independently before contacting each peer origin.
2. Each consent card SHALL name the business, origin, purpose and a bounded request preview.
3. Declining a peer SHALL send no invocation to that peer and SHALL preserve results already obtained locally or from approved peers.
4. The guesthouse request SHALL contain only dates, party size, room constraints and accommodation budget.
5. The tour request SHALL contain only date, party size, tour length, tour budget and activity preferences.
6. The UMKM request SHALL contain only date, revised itinerary spot IDs/times, party size, gift budget, ingredient/allergen preferences, shelf-life and fragility preferences.
7. Name, email, phone, provider key, other peer receipts and full conversation history SHALL NOT cross peer boundaries.
8. Private context SHALL be deny-by-default, with no private field used in the primary scenario.

## Requirement 10: Commission-neutral recommendation

1. ArdiaNova SHALL rank offers only by visitor-selected and published product criteria.
2. Commission amount or rate SHALL NOT enter the match score, tie-breaker or filtering logic.
3. The score breakdown SHALL be visible for every recommended business.
4. Changing commission while all offer facts stay constant SHALL not change recommendation order.
5. Sponsored placement, if ever demonstrated, SHALL appear in a separate labelled section and SHALL not be described as best match.
6. ArdiaNova SHALL show its traveler coordination fee before confirmation.
7. ArdiaNova SHALL show the simulated commission it would receive from every selected business.
8. Package totals SHALL not double-charge business commission to the traveler.
9. The UI SHALL show the share paid directly to local businesses and label it as a simulated transaction metric.

## Requirement 11: Combined package

1. The fixed scenario SHALL combine a guesthouse quote, safety-checked tour and route-compatible gift bundle.
2. The combined result SHALL show source business, line items, fees, commission disclosure and total IDR.
3. It SHALL show amount remaining or over the visitor's package budget.
4. It SHALL name every tour safety swap.
5. It SHALL show UMKM pickup location and time relative to the itinerary.
6. It SHALL explain each recommendation from the visible match-score criteria.
7. It SHALL not imply that displaying the package reserves any room, tour or product.

## Requirement 12: Unknown-outcome-safe UMKM reservation

1. Every simulated UMKM reservation SHALL receive a request ID and idempotency key before visitor confirmation.
2. The UMKM-owned confirmation window SHALL show products, quantities, pickup, total and simulation notice.
3. The demo SHALL support a deterministic timeout-after-commit case.
4. In that case, the order SHALL be stored exactly once while the initial receipt is reported `unknown`.
5. The runtime SHALL not automatically repeat the write.
6. A separate read SHALL reconcile the request ID against the UMKM order store.
7. Reconciliation SHALL change the visible state from `unknown` to `reconciled` and show the existing reference.
8. Repeating the idempotency key SHALL return the existing reservation without creating another.
9. The state machine SHALL be reusable and documented without tourism-specific assumptions.

## Requirement 13: Transparent proof panel

1. A proof panel SHALL show mode, caller origin, contacted peer origins and provider origin, if any.
2. It SHALL show agent/action order, consent decisions, disclosed field names, source records, score breakdown and transaction state.
3. It SHALL show that commission was excluded from ranking.
4. It SHALL never display keys, contact details or private values.
5. It SHALL distinguish returned responses, confirmed business outcomes and unknown outcomes.
6. Failures SHALL never be rendered as successful reservations.

## Requirement 14: Partner Kit and future onboarding

1. The public repository SHALL include an open-source ArdiaNova Partner Kit.
2. The kit SHALL define schemas for business profile, provenance, accommodation, tour, product, availability, quote, commission, reservation and receipt.
3. It SHALL include synthetic samples for all three peer types.
4. It SHALL include a validator and deterministic test vectors.
5. It SHALL document four onboarding modes: business-owned network, ArdiaNova-managed bundle, CSV/JSON import and authorized connector.
6. Business-owned networks SHALL be the preferred mode.
7. Managed businesses SHALL retain export, correction and deletion rights and SHALL be labelled managed by ArdiaNova.
8. Database/API credentials SHALL remain server-side and SHALL never appear in browser code or public network files.
9. Website extraction SHALL require explicit authorization and SHALL be documented as a last resort behind structured feeds.
10. The kit SHALL explain how to replace synthetic records with live records without changing the consumer contract.

## Requirement 15: Design and accessibility

1. ArdiaNova and each peer SHALL have coherent but distinct branding.
2. ArdiaNova SHALL feel like a complete travel product rather than a protocol dashboard.
3. The core demo SHALL require one primary button and normal consent/confirmation decisions.
4. Pages SHALL work at 360 pixels without horizontal page scrolling.
5. Body text and controls SHALL meet WCAG AA contrast.
6. Controls and dialogs SHALL support keyboard operation, focus visibility, Escape close and focus return.
7. Model and visitor text SHALL render inertly.
8. Error messages SHALL be written for travelers.
9. English SHALL be complete; a reviewed Bahasa Indonesia UI layer is encouraged after the core flow is stable.

## Requirement 16: Hosting, testing and conformance

1. All four sites SHALL deploy to permanent HTTPS URLs and stay available through the judging period.
2. Every site SHALL pass the repository conformance checker as applicable.
3. Every generated network SHALL pass `build_network.mjs --check`.
4. A browser test SHALL prove Instant Demo contacts only the four site origins.
5. A Live AI test SHALL prove the provider key reaches only the provider origin.
6. Tests SHALL cover consent decline, denied origin, malformed peer, stale data, peer outage, score neutrality, quote arithmetic, high-tide swap, order idempotency and reconciliation.
7. No public file SHALL contain a provider key, database credential or private customer data.
8. Production CSP and CORS SHALL be tested against peer composition and supported Live AI providers.

## Requirement 17: Impact evidence and submission

1. The project SHOULD collect permissioned feedback from at least one representative of each target business type.
2. Published interview statements SHALL be accurate and used only with permission.
3. The repository SHALL state what is implemented, simulated and future work.
4. The Devpost description SHALL lead with independent business ownership, transparent incentives and local economic participation.
5. The submission SHALL include desktop and mobile screenshots plus consent, ranking and reconciliation evidence.
6. The video SHALL be no longer than 1 minute 55 seconds and SHALL show the entrant explaining the browser demo.
7. The video SHALL show zero-key start, peer consent, high-tide swap, route-aware gift pickup, commission disclosure and unknown-outcome reconciliation.
8. No unlicensed media, unauthorized trademark or misleading real-business claim SHALL appear.
