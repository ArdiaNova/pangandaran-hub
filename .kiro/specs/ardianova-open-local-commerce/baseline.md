# Baseline: ArdiaNova Beach Tour

Recorded before migration to ArdiaNova Open Local Commerce Network.

## Repository

- Git HEAD: `3655714`
- Existing site: `examples/ardianova_beach_tour/`
- Site files excluding `node_modules`: 105
- Runtime files: 39
- Runtime source: `skills/agentify-website/runtime/`
- Existing site and `.kiro/` are untracked in this checkout.
- The user-added challenge documents `docs/min_viable.md`, `docs/overview.md`, `docs/rules.md`, and `docs/transcript.md` are also untracked and must not be overwritten.

## Automated tests

Command:

```shell
cd examples/ardianova_beach_tour
PATH=$HOME/.nvm/versions/node/v22.24.0/bin:$PATH npm test
```

Result:

```text
79 tests
79 pass
0 fail
```

This includes byte equality for every runtime file and public secret/key checks.

## Generated network check

Command:

```shell
node ../../skills/agentify-website/scripts/build_network.mjs \
  ardianova_beach_tour.hocon \
  --manifest agent-manifest.json \
  --check
```

Result: PASS; all generated files are current.

Warnings retained from baseline:

- `safety_agent` receives structured raw JSON rather than one text `request`.
- `pricing_agent` receives structured raw JSON rather than one text `request`.

The structured schemas are intentional in the existing design.

## Conformance

Command:

```shell
node conformance/check_site.mjs http://localhost:8081/ \
  --local-site --scripted-only --chrome <local-chrome>
```

Result:

```text
Result: PASS
```

Expected local warning: HTTP is used on loopback; production must use HTTPS.

The real-model request was skipped. The checker drove nine scripted Groq model requests and confirmed a grounded `get_spots` call. A real provider has not yet been verified in this baseline.

## Fixed-scenario observation

The current relative day `+2` has high tide only in the morning. A sunset-oriented itinerary starts at 13:30 and therefore produces no safety swap. The migrated Samudra fixture must cover the actual water-activity time with a high-tide or other exceeded reading so the fixed demo visibly swaps it.

Current computed scenario before fixture migration:

```text
Party: 4
Date: today + 2
Tour: full day, nature + water + sunset
Route: Cagar Alam → Pantai Timur watersports → Pantai Barat sunset
Safety swaps: 0 (afternoon reading is below limits)
Tour total: Rp 400,000
```

## Migration rollback rule

- Do not delete or rename `examples/ardianova_beach_tour/` during migration.
- Build Samudra in a new folder.
- The migration is acceptable only when Samudra passes equivalent pure-logic, action, network and conformance tests.
- No file under either runtime copy may be edited.

## Remaining baseline blocker

A real-model high-tide flow requires a visitor/provider key and must be run manually through the browser. It remains open as task 1.4; it is not a reason to block zero-API implementation.

## Task 1.4: real-model attempt (added later)
Provider: a local OpenAI-compatible free gateway (`localhost:3001/v1`, CORS allowlist includes `http://127.0.0.1:8090` only). Script: `examples/pangandaran_hub/tests/browser/run-live.mjs`.
- Run 1, model `auto`, vague prompt: the model asked clarifying questions and called no tool. Correct behavior for missing inputs.
- Run 2, model `auto`, complete prompt: 21 model calls, Teras Laut and Samudra consent cards approved and contacted. Not finished in the runtime's 90-second message limit. Pesisir Karya and the package were not reached. The free router is slow (one tool call took 45 s on `gemini-3.5-flash`; `gemini-3.8-flash` returned 502).
- Run 3, model `llama-3.3-70b` (2.5 s per tool call in a direct test): HTTP 429. The gateway's only key was paused by free-tier limits for about 24 hours. The page showed the provider host, the status and wait guidance.
- Key isolation: in all runs only `localhost:3001` received an Authorization header. No peer origin did.
- Result: a real tool-capable model calls the tools and the networks hand off correctly. One complete package with a real model is still unverified. Retry after the key resets, or add provider keys in the gateway, then run `MODEL=llama-3.3-70b node tests/browser/run-live.mjs 5`.
- Update, after a Groq key was added to the gateway: `auto` run reached all three peers (27 model calls, one 502) but hit the runtime's 90-second per-message limit at the gifts step. A pinned `qwen3.8-27b` run made 6 calls, then a 400 and a 429 ("paused about 10 minutes"). Simple tool-call timing is 0.3 to 0.5 s for `auto`, `qwen3.8-27b`, `gpt-oss-120b` and `gpt-oss-20b`, so the full flow is limited by free-tier quotas and retries, not by single-call speed.
