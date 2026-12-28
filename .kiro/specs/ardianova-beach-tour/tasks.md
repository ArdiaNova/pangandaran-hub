# Implementation Plan: ArdiaNova Beach Tour

## Overview

Implementation is in JavaScript (ES modules, Node `node:test`, `fast-check` for property tests), matching the repository's `.mjs` and `examples/` conventions. All work happens in `examples/ardianova_beach_tour/`, modelled on `examples/harbor_tours_agentified/`. The skill's `runtime/` is copied unchanged. Pure logic (planner, safety, pricing, format) is built and tested first, then wired into Site_Actions, the agent network and manifest, then the UI.

Before editing the public `agent-manifest.json` (task 6.2) or generating the network (task 6.3), restate the flagged changes from the design to the user.

## Tasks

- [x] 1. Scaffold the site folder
  - [x] 1.1 Copy `skills/agentify-website/runtime/` into `examples/ardianova_beach_tour/runtime/` without edits
    - Add a test that compares every file in the copy byte-for-byte with the skill's `runtime/`
    - _Requirements: 9.1, 10.10, 13.7_
  - [x] 1.2 Create the shell files `index.html`, `styles.css`, `favicon.svg`, `policies.html` and empty module files listed in the design
    - Use the dark obsidian and charcoal palette with gold and silver accent tokens, and a mobile-first layout
    - Add the "no payment, simulated booking" and "messages go to your chosen provider" notices
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 1.7, 6.14, 13.3, 13.4_

- [x] 2. Create the data files
  - [x] 2.1 Write `data/spots.json` with the six Spots, activities, types, hours and a full travel-time matrix
    - _Requirements: 2.1, 2.2, 2.3, 2.4_
  - [x] 2.2 Write `data/conditions.json` with Safety_Rules and readings, kept separate from code
    - Include a high-tide date, a rough-surf date and a rainy date
    - Use `relativeDay` readings so the "tomorrow" chip date and the high-tide chip date are always covered
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 12.7_
  - [x] 2.3 Write `data/prices.json` with boat rental, park tickets, guide fee, the three Transport_Options and the USD_Rate
    - _Requirements: 6.3, 6.5, 6.6_
  - [x]* 2.4 Write property test for spot catalogue completeness
    - **Property 2: Spot catalogue completeness**
    - **Validates: Requirements 2.3, 2.6**

- [x] 3. Implement the pure logic modules
  - [x] 3.1 Implement `js/format.js` with `formatIdr`, `formatUsd`, `formatTimeWib` and `escapeText`
    - _Requirements: 1.4, 1.5, 6.4, 6.5_
  - [x]* 3.2 Write property test for money and time formatting
    - **Property 1: Money and time formatting**
    - **Validates: Requirements 1.4, 1.5**
  - [x] 3.3 Implement `js/planner.js` with `orderSpots` and `planItinerary`
    - Respect opening hours, tour length budgets, the half-day default with a stated assumption, sunrise-first and sunset-last, and return `unmet` constraints
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.10_
  - [x]* 3.4 Write property test for itinerary length and opening hours
    - **Property 3: Itinerary fits length and opening hours**
    - **Validates: Requirements 4.2, 4.7**
  - [x]* 3.5 Write property test for minimal route travel against a brute-force permutation reference
    - **Property 4: Route order has minimal travel**
    - **Validates: Requirements 4.4**
  - [x]* 3.6 Write property test for sunrise first and sunset last
    - **Property 5: Sunrise first and sunset last**
    - **Validates: Requirements 4.5, 4.6**
  - [x] 3.7 Implement `js/safety.js` with `classifyActivity` and `applySafetyCheck`
    - Return `status: "unknown"` when no reading covers the date, and include the simulated-data and lifeguard notice
    - _Requirements: 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 5.12_
  - [x]* 3.8 Write property test for risk classification
    - **Property 6: Risk classification matches thresholds**
    - **Validates: Requirements 5.6**
  - [x]* 3.9 Write property test for safety check outcomes
    - **Property 7: Safety check removes risk and preserves safe activities**
    - **Validates: Requirements 5.7, 5.8, 5.9, 5.10**
  - [x] 3.10 Implement `js/pricing.js` with `estimatePrice`
    - Itemize boat rental, park tickets, guide fee and Transport_Option, compute IDR and USD totals, and report over-budget amounts with a cheaper suggestion
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_
  - [x]* 3.11 Write property test for price estimate arithmetic
    - **Property 8: Price estimate arithmetic**
    - **Validates: Requirements 6.3, 6.4**
  - [x]* 3.12 Write property test for pricing the revised itinerary
    - **Property 9: Pricing follows the revised itinerary**
    - **Validates: Requirements 6.7**
  - [x]* 3.13 Write property test for over-budget reporting
    - **Property 10: Over-budget reporting**
    - **Validates: Requirements 6.8**

- [x] 4. Checkpoint: pure logic
  - Run all tests so far and ask the user if any questions arise.

- [x] 5. Implement TourState and Site_Actions
  - [x] 5.1 Implement `js/tour-state.js` holding itinerary, swaps, safety status, estimate and booking
    - _Requirements: 7.5_
  - [x] 5.2 Implement `site-actions.js` registering `get_spots`, `plan_itinerary`, `get_conditions`, `apply_safety_check`, `estimate_price` and `confirm_booking`
    - Load the three data files, write results to TourState, and mark which actions the bridge may share
    - _Requirements: 4.1, 4.8, 5.5, 6.1, 7.1, 7.2, 7.3, 8.9, 9.5_
  - [x] 5.3 Implement `confirm_booking` with a confirmation dialog, reference code, refusal on unchecked itineraries and the irreversible flag
    - _Requirements: 6.9, 6.10, 6.11, 6.12, 6.13, 6.14, 8.10_
  - [x]* 5.4 Write property test for booking refusal without a safety check
    - **Property 11: Booking requires a safety check**
    - **Validates: Requirements 6.12**
  - [x] 5.5 Write example tests for the actions using the harbor test harness stubs
    - Cover action registration, bridge sharing (reads shared, booking not shared), confirmation accept and decline, and state hand-off
    - _Requirements: 6.9, 6.10, 6.11, 7.5, 8.9, 8.10, 9.5_

- [x] 6. Define the agent network and public manifest
  - [x] 6.1 Write `ardianova_beach_tour.hocon` with the three agents, front man, `tools`, JSON schemas, scoped `website_*` tools, Groq default model and simulation disclaimers
    - Itinerary_Agent input requires `request`. Safety_Agent requires `itinerary` and `date`. Pricing_Agent requires `itinerary` and `party_size`, with optional `transport` and `budget_idr`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 4.1, 4.8, 4.9, 5.12, 7.1, 7.2, 7.3, 7.4, 8.4, 8.5, 8.6, 11.2_
  - [x] 6.2 Write `agent-manifest.json` (flagged public file)
    - Set Groq `llm_router`, closed `peer_policy` with empty `allowed_peers`, `linking.exports`, `actions.agentTools` and the three chip prompts as `sample_queries`, with no secrets
    - Confirm the flagged changes with the user before writing
    - _Requirements: 8.1, 8.2, 8.7, 8.11, 8.14, 9.5, 11.1, 12.6_
  - [x] 6.3 Run `skills/agentify-website/scripts/build_network.mjs` to generate the network file, `agent-mcp.json`, `.well-known/` and `bridge/`, then run it with `--check`
    - Add example tests for agent count, schemas, CORS header settings, generated-file freshness and absence of keys
    - _Requirements: 3.1, 8.3, 8.8, 8.12, 8.14, 13.2_

- [x] 7. Build the UI layer
  - [x] 7.1 Render the Spot cards and price list in `index.html` and `site.js` from the data files
    - _Requirements: 1.4, 2.5, 6.6_
  - [x] 7.2 Implement `site.js` boot of the runtime, status line, chat submit through the Itinerary_Agent, no-key message and runtime-failure fallback
    - Make no request to any host other than the site origin and the chosen provider
    - _Requirements: 1.9, 9.2, 9.3, 9.4, 9.6, 9.7_
  - [x] 7.3 Implement inert output rendering using `textContent` for model output and visitor text
    - _Requirements: 13.5, 13.6_
  - [x]* 7.4 Write property test for inert rendering
    - **Property 14: Output is rendered inert**
    - **Validates: Requirements 13.5, 13.6**
  - [x] 7.5 Implement `js/trace-panel.js` with `reduceTrace`, the key redactor and a collapsible panel
    - Show agent name and caller, tool status and duration, distinct Itinerary, Safety Check and Pricing labels, failures, clearing on new run, keyboard operation and `aria-expanded`
    - Subscribe to `TraceBus` only, with no edits in `runtime/`
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10_
  - [x]* 7.6 Write property test for trace ordering
    - **Property 12: Trace order preserved**
    - **Validates: Requirements 10.2**
  - [x] 7.7 Implement `js/settings-modal.js` and `ProviderStore`
    - Fields for key, provider URL (pre-filled with Groq) and model ID, masked key, clear button, `localStorage` storage, immediate model change, focus trap, Escape close, focus return, and the 404 and 401 guidance messages
    - _Requirements: 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10, 11.11, 11.12, 11.13, 11.14_
  - [x]* 7.8 Write property test for key non-leakage
    - **Property 13: The API key never leaks**
    - **Validates: Requirements 10.7, 11.9, 11.10**
  - [x] 7.9 Implement the three Quick Try chips
    - Submit on click with a key, open the Settings modal and keep the prompt without a key, and disable chips while a run is in progress
    - Add an example test that each chip's date resolves to a covered Conditions_Dataset reading and that the second chip date has a high-tide swap
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7_

- [x] 8. Checkpoint: site assembled
  - Run all tests, rebuild with `build_network.mjs --check`, and ask the user if any questions arise.

- [x] 9. Integration, documentation and conformance
  - [x] 9.1 Write integration tests with a scripted model for each chip
    - Assert the Itinerary, Safety Check, Pricing trace order, the safety swap on the high-tide chip, the budget handling on the sunset chip, and the IDR totals
    - _Requirements: 4.9, 5.7, 6.8, 7.1, 7.2, 7.3, 7.4, 10.2, 10.5, 12.3_
  - [x] 9.2 Write `README.md` with the network URL, how a guesthouse site lists it in `tools`, sample queries, BYOK storage notes (`localStorage`, runtime `sessionStorage` and loopback cookie), and a low-spend-key recommendation
    - _Requirements: 8.13, 11.15_
  - [x] 9.3 Run `conformance/check_site.mjs` against the site and fix any failures until `Result: PASS`
    - _Requirements: 13.1, 13.2_
  - [x] 9.4 Verify no files outside `examples/ardianova_beach_tour/` changed, apart from documentation that lists the site
    - _Requirements: 13.7_

- [x] 10. Final checkpoint
  - Run the full test suite and conformance check, and ask the user if any questions arise.

## Notes

- Tasks marked `*` are optional property tests and can be skipped for a faster MVP. Each one maps to exactly one design property.
- The default Groq model ID is chosen and verified against Groq's current model list when task 6.1 runs.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "2.1", "2.2", "2.3", "3.1"] },
    { "id": 1, "tasks": ["2.4", "3.2", "3.3", "3.7", "3.10", "5.1", "7.1", "7.3", "7.5", "7.7"] },
    { "id": 2, "tasks": ["3.4", "3.5", "3.6", "3.8", "3.9", "3.11", "3.12", "3.13", "5.2", "7.4", "7.6", "7.8", "7.9"] },
    { "id": 3, "tasks": ["4", "5.3", "6.1", "7.2"] },
    { "id": 4, "tasks": ["5.4", "5.5", "6.2"] },
    { "id": 5, "tasks": ["6.3"] },
    { "id": 6, "tasks": ["8"] },
    { "id": 7, "tasks": ["9.1", "9.2", "9.4"] },
    { "id": 8, "tasks": ["9.3"] },
    { "id": 9, "tasks": ["10"] }
  ]
}
```
