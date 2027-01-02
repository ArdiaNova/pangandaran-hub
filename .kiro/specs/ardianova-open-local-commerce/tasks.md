# Implementation Plan: ArdiaNova Open Local Commerce Network

## Execution rule

Build in proof order. Do not start visual polish, extra products or live connectors before the complete zero-key four-site flow works locally.

## Rename (Dec 28)
The concierge is now **Pangandaran Hub**: folder `examples/pangandaran_hub`, network `pangandaran_hub`, data value `managedBy: "pangandaran_hub"` (Partner Kit schemas migrated). The spec folder, the `packages/ardianova-partner-kit` folder name and internal code identifiers (for example `ardianovaRevenue`) keep the old name. Backup before the rename: `~/backups/ardianova-before-rename-20261228-100749.tar.gz`. Manual test steps: `examples/pangandaran_hub/manual-test-steps.md`.

## Tasks

- [x] 1. Baseline and migration safety
  - [x] 1.1 Run current ArdiaNova tests on Node 22 and record result
  - [x] 1.2 Run current network `--check` and scripted conformance check
  - [x] 1.3 Record current file inventory, public secret scan and runtime byte-equality result
  - [x] 1.4 Attempt one current high-tide flow with a real tool-capable model; record result or blocking setup (attempted 3 times via tests/browser/run-live.mjs; see baseline.md: tool calls work, no full run finished before the free key hit its limit)
  - [x] 1.5 Create `baseline.md` with commands, outputs and migration rollback point
  - _Requirements: 3, 4, 16_

- [x] 2. Freeze identities, contracts and demo economics
  - [x] 2.1 Confirm original fictional names, notices and visual direction for all four sites
  - [x] 2.2 Define provenance, business, stay, tour, gift, quote, commission, package and receipt contracts
  - [x] 2.3 Define exact peer request allowlists and forbidden fields
  - [x] 2.4 Define visible ranking weights and synthetic fee/commission fixtures
  - [x] 2.5 Define fixed relative dates, package budget and expected demo totals
  - [x] 2.6 Reserve local development origins and production-origin placeholders
  - [x] 2.7 Write `contracts.md`; treat changes after implementation as migrations
  - _Requirements: 1, 2, 5, 9, 10, 11_

- [x] 3. Build ArdiaNova Partner Kit foundation
  - [x] 3.1 Create package folder, explicit licence and README
  - [x] 3.2 Write JSON Schemas for provenance, business, accommodation, tour, product, availability, quote, commission, reservation and receipt
  - [x] 3.3 Implement bounded JSON validation with unsafe-key rejection
  - [x] 3.4 Implement provenance freshness evaluation
  - [x] 3.5 Add synthetic examples for all three peer types
  - [x] 3.6 Add tests for valid, stale, malformed and unsafe records
  - [x] 3.7 Document business-owned, managed, file-import and authorized-connector modes
  - _Requirements: 5, 14_

- [x] 4. Migrate the existing tour into Samudra peer
  - [x] 4.1 Copy the working tour site into `examples/samudra_pangandaran_tours/` without deleting the baseline
  - [x] 4.2 Rebrand visitor content, network names, manifests and generated file names
  - [x] 4.3 Preserve pure route, safety, pricing and format modules
  - [x] 4.4 Refactor bridge handlers to expose stateless `get_spots`, `plan_itinerary`, `get_conditions`, `apply_safety_check` and `estimate_price`
  - [x] 4.5 Keep all booking actions unavailable to peers
  - [x] 4.6 Add provenance and synthetic-data labels to the peer output
  - [x] 4.7 Rebuild generated files and pass all migrated tests
  - _Requirements: 2, 5, 7, 9_

- [x] 5. Build Teras Laut Guesthouse peer
  - [x] 5.1 Scaffold original static site and byte-identical runtime copy
  - [x] 5.2 Add three synthetic room types and relative-day availability
  - [x] 5.3 Implement room capacity, availability and stay quote pure functions
  - [x] 5.4 Register local and bridge reads with identical schemas
  - [x] 5.5 Build one-agent network, manifest and generated files
  - [x] 5.6 Render catalogue, prices, accessibility, provenance and photo credits without runtime dependency
  - [x] 5.7 Add property, action, network, layout and conformance tests
  - _Requirements: 2, 5, 6, 9, 15, 16_

- [x] 6. Build Pesisir Karya UMKM peer
  - [x] 6.1 Scaffold original static site and byte-identical runtime copy
  - [x] 6.2 Add six to eight synthetic products and route-aware pickup locations
  - [x] 6.3 Implement stock, ingredient, listed-allergen, shelf-life, fragility and gift-budget filtering
  - [x] 6.4 Implement itinerary-time to pickup-opening matching
  - [x] 6.5 Implement deterministic bundle optimization and unmet constraints
  - [x] 6.6 Register catalogue, recommendation and quote reads
  - [x] 6.7 Build two-agent network: gift advisor and order reconciler
  - [x] 6.8 Render product catalogue, warnings, provenance and credits without runtime dependency
  - [x] 6.9 Add property, action, network, layout and conformance tests
  - _Requirements: 2, 5, 8, 9, 15, 16_

- [x] 7. Implement reusable Outcome Ledger in Pesisir
  - [x] 7.1 Implement generic legal state transitions
  - [x] 7.2 Implement idempotent browser-local order store
  - [x] 7.3 Implement normal, timeout-before-commit and timeout-after-commit harnesses
  - [x] 7.4 Register irreversible `reserve_pickup` and read-only `get_order_status`
  - [x] 7.5 Build store-owned confirmation window and simulation notice
  - [x] 7.6 Prove timeout-after-commit creates one order, reports unknown and reconciles
  - [x] 7.7 Publish standalone docs and deterministic test vectors
  - _Requirements: 12, 13, 14_

- [x] 8. Build ArdiaNova coordination logic
  - [x] 8.1 Scaffold `examples/pangandaran_hub/` with original UI and runtime copy
  - [x] 8.2 Implement package composition from typed peer results
  - [x] 8.3 Implement visitor-visible scoring independent of commission
  - [x] 8.4 Implement traveler fee, peer commission and local-business-share arithmetic
  - [x] 8.5 Implement partial-package behavior for declined or unavailable peers
  - [x] 8.6 Implement provenance/source labels and stale-data exclusion
  - [x] 8.7 Add property tests proving commission changes cannot change ranking
  - [x] 8.8 Add arithmetic, malformed-peer and partial-package tests
  - _Requirements: 1, 5, 10, 11, 13_

- [x] 9. Define ArdiaNova network and peer policy
  - [x] 9.1 Write Travel Concierge, Package Composer and Transaction Coordinator agents
  - [x] 9.2 Give each only required local actions and peer tools
  - [x] 9.3 Reference all three exact named peer URLs
  - [x] 9.4 Use closed peer policy with only the three peer origins
  - [x] 9.5 Explicitly forbid private values in peer requests
  - [x] 9.6 Add sample queries for Instant Demo and Live AI
  - [x] 9.7 Confirm public manifest, origin and default-router changes with the user before writing
  - [x] 9.8 Build generated files and run `--check`
  - _Requirements: 1, 2, 4, 9, 16_

- [x] 10. Implement zero-API Deterministic Demo Model
  - [x] 10.1 Implement runtime-compatible deterministic model in site-layer code
  - [x] 10.2 Implement finite-state tool selection for all seven meaningful agents
  - [x] 10.3 Consume action receipts rather than duplicating business logic
  - [x] 10.4 Label every model span and answer as scripted local demo
  - [x] 10.5 Reject arbitrary prompts and offer Live AI
  - [x] 10.6 Add a network request guard allowing only the four static site origins
  - [x] 10.7 Complete guided scenario in under 20 seconds after load
  - [x] 10.8 Add tool-sequence and zero-external-request tests
  - _Requirements: 3, 13, 16_

- [x] 11. Wire four-site execution locally
  - [x] 11.1 Serve all four sites on distinct local origins
  - [x] 11.2 Verify public manifests, exact network resolution and CORS
  - [x] 11.3 Require separate consent for each peer
  - [x] 11.4 Complete stay → tour safety/price → gift pickup → combined package
  - [x] 11.5 Assert exact field allowlists and absence of private context
  - [x] 11.6 Verify declined peer yields a useful partial package
  - [x] 11.7 Verify denied and redirected origins fail visibly (denied: tests/peer-policy.test.mjs; redirected: js/request-guard.js installRedirectRefusal, tests/redirect.test.mjs and tests/browser/check-redirect.mjs)
  - [x] 11.8 Verify UMKM unknown outcome reconciles without repeating write
  - _Requirements: 1, 2, 9, 11, 12, 13_

- [x] 12. Checkpoint: complete winning mechanism
  - Run all four site tests and network checks. (48 + 15 + 81 + 28 tests pass; all four `--check` runs exit 0)
  - Run the entire Instant Demo from a clean browser with no storage or key. (Node 22, Chromium; four origins contacted, no page errors)
  - Confirm separate consent, high-tide swap, route-compatible pickup, commission-neutral score and reconciliation.
  - **Hard stop:** if this flow is unreliable, remove secondary UI features and fix it. Add no business type or peer.

- [ ] 13. Build polished product interfaces
  - [x] 13.1 Build ArdiaNova hero, request summary and one-click Instant Demo
  - [x] 13.2 Add explicit Instant Demo / Live AI mode control
  - [x] 13.3 Render combined package and partial package states
  - [x] 13.4 Render score breakdown, traveler total, business amounts and ArdiaNova earnings
  - [x] 13.5 Render itinerary safety swaps and UMKM pickup in context
  - [x] 13.6 Build proof panel tabs: Flow, Data, Money, Transaction
  - [x] 13.7 Link Partner Kit from a `For local businesses` section
  - [x] 13.8 Complete keyboard, focus, inert-rendering, contrast and mobile behavior (text pairs measured at 6.38:1 or better; 360px has no overflow, asserted in tests/browser/check-ui.mjs; no manual screen-reader pass)
  - [ ] 13.9 Add reviewed Bahasa Indonesia labels only if the English flow is stable (deferred: not started)
  - _Requirements: 10, 11, 13, 14, 15_

- [x] 14. Cross-origin, privacy and failure tests
  - [x] 14.1 Script the exact four-origin Instant Demo in a browser (tests/browser/check-ui.mjs)
  - [x] 14.2 Assert only four site origins are contacted (tests/browser/check-ui.mjs)
  - [x] 14.3 Assert independent consent and decline behavior (tests/browser/check-ui.mjs)
  - [x] 14.4 Assert key reaches only provider in Live AI and no peer (3 live runs: only localhost:3001 received an Authorization header, no peer did; tests/browser/run-live.mjs)
  - [x] 14.5 Assert stale, invalid and unavailable peers are excluded without invented data (ardianova tests/package.test.mjs)
  - [x] 14.6 Assert score neutrality under arbitrary commission changes (property tests in tests/package.test.mjs)
  - [x] 14.7 Assert order idempotency and unknown-outcome reconciliation (pesisir outcome-ledger tests, ardianova demo-flow, browser run)
  - [x] 14.8 Run `check_partner.mjs` for allowed and denied origin pairs (all three peers OK from :8090; peers publish public files with CORS *, so denial of other origins is enforced by the caller policy in tests/peer-policy.test.mjs)
  - _Requirements: 2, 3, 4, 5, 9, 10, 12, 16_

- [ ] 15. Live AI compatibility
  - [x] 15.1 Choose one current tool-capable model and compatible production CSP allowlist (DeepSeek `deepseek-flash` via https://api.deepseek.com, which allows browser requests from both hub origins. Non-thinking mode is required: js/provider-tuning.js adds it. With it a full trip takes 32-38 s, median 1-1.5 s per call)
  - [ ] 15.2 Run the primary flow at least five times and record success/latency (8 runs with deepseek-flash after the 15.3 fix: 2 complete packages; 3 partial, all missing gifts (2x Pesisir found no bundle for the model's request, 1x DeepSeek HTTP 500); 3 with no package (DeepSeek HTTP 500, or 90 s ran out when DeepSeek slowed to a 3.2 s median). Stay and tour were never rejected)
  - [x] 15.3 Fix instruction and schema failures without weakening page-code validation (js/peer-receipts.js: the package is built from each business's own action results received over its bridge, so no model copies data; the same composePackage validation runs on them; a tour price is used only if computed for the safety-checked route. Stay and tour now pass on every run that finishes)
  - [x] 15.4 Verify no-key, 401, 404, 429 and provider-offline guidance (tests/browser/check-provider-errors.mjs; 429 seen live. A 404 from this gateway has no CORS headers, so the page shows the generic "cannot connect, check URL and CORS" guidance, not a 404-specific message)
  - [x] 15.5 Keep submission demo independent of provider availability (Instant Demo uses no provider and contacts only the four site origins; tests/browser/check-ui.mjs)
  - _Requirements: 4, 16_

- [ ] 16. Real-world validation
  - [ ] 16.1 Prepare a five-question interview script and concise architecture illustration
  - [ ] 16.2 Seek permissioned feedback from a guesthouse, tour operator and UMKM seller
  - [ ] 16.3 Record only accurate findings and permission status
  - [ ] 16.4 Adjust onboarding modes and commercial assumptions based on findings
  - [ ] 16.5 Do not add real names, logos or data without explicit permission
  - _Requirements: 5, 14, 17_

- [x] 17. Permanent deployment
  - [x] 17.1 Deploy four clean static bundles to stable HTTPS origins (Vercel: pangandaran-hub, teraslautguesthouse, samudrapangandarantours, pesisirkaryaumkm .vercel.app)
  - [x] 17.2 Replace local origin placeholders and rebuild all generated outputs (pangandaran_hub/origins.json and tools/set-origins.mjs dev|prod; committed state is prod)
  - [x] 17.3 Test CORS, bridge framing, redirects and CSP (live: CORS * on public files, sandbox CSP via vercel.json, bridge frames load; redirect refusal tested locally)
  - [x] 17.4 Run conformance checks for all sites (conformance/check_site.mjs on all four live sites: PASS, no FAIL or WARN; real model request skipped, no key)
  - [x] 17.5 Run production cross-site browser tests from a fresh profile (ORIGINS=prod check-ui.mjs and run-demo.mjs pass on Vercel, including lost-reply reconciliation; the status read now runs in Pesisir's own window because *.vercel.app frames get partitioned storage)
  - [x] 17.6 Confirm hosting through January 18, 2027 (Vercel Hobby: free, no end date, 100 GB transfer and 1M CDN requests per month; going over a limit pauses it for 30 days. Keep the four projects and the GitHub repo in place)
  - _Requirements: 2, 4, 16_

- [x] 18. Public repository and community package
  - [x] 18.1 Add explicit open-source licences (Apache-2.0 LICENSE and package.json licence in all four sites and the kit; photo credits in data/credits.json and policies pages; examples/pangandaran_hub/tests/credits.test.mjs)
  - [x] 18.2 Publish Partner Kit schemas, validator, examples and onboarding docs (pushed to github.com/ArdiaNova/pangandaran-hub, packages/ardianova-partner-kit)
  - [x] 18.3 Publish Outcome Ledger docs and test vectors (examples/pesisir_karya_umkm/docs/outcome-ledger.md and outcome-ledger.vectors.json, run by tests/vectors.test.mjs)
  - [x] 18.4 Document synthetic/live/managed data replacement (Partner Kit README, "Replacing demo records" and onboarding modes)
  - [x] 18.5 Run secret, licence and clean-install checks (fresh clone from GitHub: npm ci + all suites pass, 21 kit examples valid; no key-shaped strings outside tests, no .env tracked; Apache-2.0 in all five packages; every photo credited)
  - _Requirements: 5, 12, 14, 17_

- [ ] 19. Submission package
  - [x] 19.1 Write Devpost description around independent ownership and transparent incentives (submission/devpost-description.md)
  - [x] 19.2 State implemented, simulated and future behavior precisely (description table and hub README section)
  - [x] 19.3 Capture desktop, mobile, consent, ranking, money and reconciliation screenshots (submission/screenshots, 11 images from the live sites; tests/browser/capture-screenshots.mjs)
  - [x] 19.4 Write and rehearse a 1:55 video script (submission/video-script.md, about 280 words; rehearsal is yours)
  - [ ] 19.5 Record the zero-key browser demo with entrant narration and visible origins (silent screen recording done: submission/video/demo-silent.mp4, 1:53, live Vercel addresses visible, waits fast-forwarded and labelled; tools/mix-voice.py mixes voice clips. Open: the voice clips in voice/ total 2:37 as named, over the 1:55 limit, see summary)
  - [x] 19.6 Verify no unlicensed media, unauthorized marks or misleading claims (submission/checks.md)
  - [x] 19.7 Test every public link anonymously (34 links, all 2xx; submission/checks.md)
  - _Requirements: 17_

- [ ] 20. Final checkpoint
  - Run everything from a clean checkout. (done at daa0921: all 196 tests pass, generated files current)
  - Run Instant Demo from a fresh browser with no key. (done on the live sites, including the reconciled reservation, no page errors)
  - Run one Live AI smoke test. (open: needs you to run it, see below)
  - Run all conformance, generated-file, CORS, origin, privacy and secret checks. (done: submission/checks.md)
  - Live AI smoke test command, from examples/pangandaran_hub: `node tools/set-origins.mjs dev`, then `node tests/browser/run-live.mjs 1`, then `node tools/set-origins.mjs prod`.
  - Stop when green. Add no late feature.

## Dependency waves

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2"] },
    { "id": 1, "tasks": ["3", "4", "5", "6"] },
    { "id": 2, "tasks": ["7", "8", "9"] },
    { "id": 3, "tasks": ["10", "11"] },
    { "id": 4, "tasks": ["12"] },
    { "id": 5, "tasks": ["13", "14", "15", "16"] },
    { "id": 6, "tasks": ["17", "18"] },
    { "id": 7, "tasks": ["19"] },
    { "id": 8, "tasks": ["20"] }
  ]
}
```
