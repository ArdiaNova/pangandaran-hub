# Implementation Plan: ArdiaNova Local Travel Network

## Working rule

Finish each checkpoint before adding scope. The submission-critical path is:

1. zero-key deterministic demo on one origin;
2. complete peer flow on two local origins;
3. Outcome Ledger reconciliation;
4. two permanent HTTPS origins;
5. submission evidence.

Do not add a third peer, payment, maps, accounts, live weather or real booking inventory.

## Tasks

- [ ] 1. Baseline and release safety
  - [ ] 1.1 Run and record the current ArdiaNova tests, network `--check` and conformance result
  - [ ] 1.2 Save a clean list of existing files and confirm no runtime file is changed during this project
  - [ ] 1.3 Run the current high-tide flow once with a real tool-capable model and record failures before changing architecture
  - [ ] 1.4 Create a public-repository readiness checklist: licence, no secrets, photo licences, clean install, README
  - _Requirements: 4, 12, 13, 14_

- [ ] 2. Freeze the cross-site contract
  - [ ] 2.1 Choose the guesthouse name, room catalogue, visual identity and one fixed demo scenario
  - [ ] 2.2 Write the exact peer request schema and field allowlist
  - [ ] 2.3 Write the combined result schema and source labels
  - [ ] 2.4 Choose local origins for development and reserve two permanent HTTPS deployment targets
  - [ ] 2.5 Decide the production provider allowlist for Live AI Mode and CSP compatibility
  - _Requirements: 1, 2, 5, 6, 8, 11, 12_

- [ ] 3. Make ArdiaNova fully callable as a peer
  - [ ] 3.1 Refactor local action handlers so pure stateless planning, safety and pricing can be reused by the bridge without TourState
  - [ ] 3.2 Add bridge definitions for `plan_itinerary` and `apply_safety_check` with schemas identical to local actions
  - [ ] 3.3 Keep `confirm_booking` local-only and prove it is absent from the bridge
  - [ ] 3.4 Limit bridge callers to the guesthouse development origin; no wildcard
  - [ ] 3.5 Add tests that the five peer reads complete itinerary → safety → pricing with no page state
  - [ ] 3.6 Add a peer-facing integration test for the high-tide swap and IDR total
  - _Requirements: 2, 6, 7_

- [ ] 4. Scaffold Teras Laut Guesthouse
  - [ ] 4.1 Create `examples/teras_laut_guesthouse/` with its own copied runtime and byte-equality test
  - [ ] 4.2 Create original guesthouse HTML, CSS, favicon, policies and README
  - [ ] 4.3 Add static room data with at least three room types, amenities, accessibility, IDR prices and relative-day availability
  - [ ] 4.4 Add locally bundled free-licence photos and a visible credits section
  - [ ] 4.5 Render rooms and fallback content before runtime boot
  - [ ] 4.6 Add mobile layout and contrast tests
  - _Requirements: 1, 11, 12_

- [ ] 5. Implement guesthouse pure logic and state
  - [ ] 5.1 Implement room capacity and availability checks
  - [ ] 5.2 Implement stay quote arithmetic for dates, nights, room quantity and IDR total
  - [ ] 5.3 Implement combined stay + tour totals and over-budget reporting
  - [ ] 5.4 Implement source labels distinguishing Guesthouse and ArdiaNova facts
  - [ ] 5.5 Add property tests for arithmetic, availability and combined budget results
  - _Requirements: 1, 8_

- [ ] 6. Implement the reusable Outcome Ledger
  - [ ] 6.1 Create a tourism-independent `OutcomeLedger` state machine with legal-transition validation
  - [ ] 6.2 Create an idempotent browser-local `BookingStore`
  - [ ] 6.3 Implement normal commit, timeout-before-commit and timeout-after-commit harnesses
  - [ ] 6.4 Implement status lookup and reconciliation by request ID
  - [ ] 6.5 Prove repeated idempotency keys create exactly one booking
  - [ ] 6.6 Add deterministic test vectors and standalone module documentation
  - [ ] 6.7 Add exportable plain-JSON receipts with no private values
  - _Requirements: 9, 10, 13_

- [ ] 7. Implement guesthouse Site_Actions
  - [ ] 7.1 Register `get_rooms`, `check_availability`, `quote_stay`, `confirm_stay` and `get_booking_status`
  - [ ] 7.2 Keep reads stateless and write state only for the current visitor
  - [ ] 7.3 Mark `confirm_stay` irreversible and show the full confirmation summary
  - [ ] 7.4 Make `confirm_stay` support the deterministic timeout-after-commit test flag only in Instant Demo mode
  - [ ] 7.5 Refuse booking without a current quote and visitor confirmation
  - [ ] 7.6 Add action registration, accept, decline, idempotency, unknown and reconciliation tests
  - _Requirements: 8, 9_

- [ ] 8. Build the zero-API deterministic model
  - [ ] 8.1 Implement `DeterministicDemoModel` behind the runtime chat interface without editing runtime files
  - [ ] 8.2 Implement finite-state tool selection for guesthouse concierge, ArdiaNova agents and booking reconciler
  - [ ] 8.3 Reject arbitrary prompts in Instant Demo and point to Live AI Mode
  - [ ] 8.4 Label every model span and answer as deterministic demo
  - [ ] 8.5 Add a request guard that fails if Instant Demo contacts any origin except the two sites
  - [ ] 8.6 Add tests that the model consumes receipts rather than calculating business facts
  - [ ] 8.7 Benchmark the local guided flow and keep it below 20 seconds after load
  - _Requirements: 3, 10_

- [ ] 9. Define the guesthouse network and public manifest
  - [ ] 9.1 Write the two-agent HOCON network: `guesthouse_concierge` and `booking_reconciler`
  - [ ] 9.2 Give agents only the website actions they need
  - [ ] 9.3 Add the exact ArdiaNova network URL to the front agent tools and link label
  - [ ] 9.4 Set peer policy to closed and allow only ArdiaNova's development origin
  - [ ] 9.5 Set default inference for Instant Demo while retaining an explicit supported BYOK route
  - [ ] 9.6 List one Instant Demo query and one Live AI query as sample queries
  - [ ] 9.7 Confirm public manifest, peer origins and default router changes with the user before writing
  - [ ] 9.8 Build generated network, bridge and discovery files, then run `--check`
  - _Requirements: 2, 3, 4, 5, 6, 12_

- [ ] 10. Wire cross-site execution locally
  - [ ] 10.1 Serve guesthouse and tour on different local origins using the repository server
  - [ ] 10.2 Verify exact named-network resolution and CORS
  - [ ] 10.3 Show runtime consent before peer fetch/call
  - [ ] 10.4 Complete the guided Guesthouse → ArdiaNova → Itinerary → Safety → Pricing flow
  - [ ] 10.5 Pass only allowlisted fields and prove private context is absent
  - [ ] 10.6 Verify the Tour Site receives no model key in Live AI Mode
  - [ ] 10.7 Verify declined consent sends no peer invocation and preserves the stay quote
  - [ ] 10.8 Verify denied and redirected origins fail visibly
  - _Requirements: 2, 5, 6, 7, 8_

- [ ] 11. Checkpoint: core winning story
  - Run both test suites, both network checks and the complete Instant Demo locally.
  - Confirm the demo shows consent, peer agent order, safety swap and combined total.
  - **Hard stop:** if the peer flow is not reliable, do not add more product features. Fix it or fall back to a standalone Outcome Ledger demonstration inside ArdiaNova.

- [ ] 12. Build product UI and trust proof
  - [ ] 12.1 Build the guesthouse landing page, room cards and combined planner
  - [ ] 12.2 Make `Run instant demo — no API key` the primary action
  - [ ] 12.3 Add an explicit Instant Demo / Live AI mode switch that cannot change mid-run
  - [ ] 12.4 Render combined quote, safety swaps and source attribution
  - [ ] 12.5 Build Flow, Data and Transaction tabs in the proof panel
  - [ ] 12.6 Show caller, peer, provider, disclosed fields, consent and ledger transitions without secrets
  - [ ] 12.7 Render unknown outcome as a warning and reconciliation as a separate successful step
  - [ ] 12.8 Implement accessible dialogs, keyboard operation and focus behavior
  - [ ] 12.9 Add inert-rendering and key-redaction property tests
  - _Requirements: 3, 4, 5, 8, 9, 10, 11_

- [ ] 13. Cross-origin and failure integration tests
  - [ ] 13.1 Add scripted browser test for the exact two-origin Instant Demo
  - [ ] 13.2 Assert all Instant Demo requests target only guesthouse or tour origins
  - [ ] 13.3 Assert Live AI sends the key only to the provider and never to the peer
  - [ ] 13.4 Assert consent decline, denied origin, invalid network and peer-offline behavior
  - [ ] 13.5 Assert timeout-after-commit creates one booking and reconciles it
  - [ ] 13.6 Assert trace order and source-labelled combined totals
  - [ ] 13.7 Run `check_partner.mjs` in both expected and denied directions
  - _Requirements: 2, 3, 5, 6, 7, 8, 9, 10, 14_

- [ ] 14. Live AI compatibility
  - [ ] 14.1 Choose and verify one current tool-capable model
  - [ ] 14.2 Run the primary scenario at least five times and record success rate and latency
  - [ ] 14.3 Fix instruction or schema failures without weakening deterministic validation
  - [ ] 14.4 Verify provider 401, 404 and 429 guidance
  - [ ] 14.5 Keep the recorded demo independent of this path
  - _Requirements: 4, 14_

- [ ] 15. Permanent deployment
  - [ ] 15.1 Deploy both clean static bundles to separate permanent HTTPS origins
  - [ ] 15.2 Replace development origin placeholders in manifests, HOCON, bridges and links
  - [ ] 15.3 Rebuild generated files; never hand-edit generated outputs
  - [ ] 15.4 Add and test CORS headers, bridge framing and Content Security Policy
  - [ ] 15.5 Run both conformance checks against public URLs until both pass
  - [ ] 15.6 Run cross-site browser tests against production origins
  - [ ] 15.7 Confirm both URLs will stay online through January 18, 2027
  - _Requirements: 2, 5, 6, 12, 14_

- [ ] 16. Community package
  - [ ] 16.1 Extract Outcome Ledger documentation, test vectors and minimal example
  - [ ] 16.2 Add an explicit open-source licence
  - [ ] 16.3 Publish source in a public repository with no secrets or generated clutter
  - [ ] 16.4 Write a short guide: `Prevent duplicate agent bookings after an unknown outcome`
  - [ ] 16.5 Link the contribution from both site READMEs
  - _Requirements: 13_

- [ ] 17. Submission package
  - [ ] 17.1 Write Devpost description around independent small-business composition, not generic trip planning
  - [ ] 17.2 Explain the zero-API Instant Demo and optional Live AI path accurately
  - [ ] 17.3 Capture desktop, mobile, consent, swap and reconciliation screenshots
  - [ ] 17.4 Write and rehearse a 1:55 video script
  - [ ] 17.5 Record the two-origin demo with browser address/origin evidence and the entrant's own narration
  - [ ] 17.6 Verify no copyrighted music, unlicensed image or third-party trademark appears
  - [ ] 17.7 Add concise testing instructions and public URLs
  - _Requirements: 13, 14_

- [ ] 18. Final checkpoint
  - Run all tests from a clean checkout.
  - Run both generated-file checks and conformance checks.
  - Run the Instant Demo from a fresh browser profile with no key.
  - Run one Live AI smoke test.
  - Test all submission links and the YouTube video anonymously.
  - Stop when all requirements are satisfied; add no late features.

## Dependency waves

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3", "4", "5", "6"] },
    { "id": 2, "tasks": ["7", "8", "9"] },
    { "id": 3, "tasks": ["10"] },
    { "id": 4, "tasks": ["11"] },
    { "id": 5, "tasks": ["12", "13"] },
    { "id": 6, "tasks": ["14", "15", "16"] },
    { "id": 7, "tasks": ["17"] },
    { "id": 8, "tasks": ["18"] }
  ]
}
```
