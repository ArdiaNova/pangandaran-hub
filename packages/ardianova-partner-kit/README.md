# Pangandaran Hub Partner Kit

A dependency-free data contract and validator for independently owned local-business agent sites. It is part of the Pangandaran Hub Open Local Commerce demonstration.

The kit does **not** send data anywhere. It validates local JSON and evaluates freshness. All included businesses, prices, availability, stock and reservations are synthetic.

## Validate the examples

```shell
cd packages/ardianova-partner-kit
npm test
npm run validate:examples
node src/validate.mjs schemas/product.schema.json examples/umkm/banana-chips.json
```

## Schemas

- `provenance`: who owns a record, where it came from, its version and freshness.
- `business`: public business identity and synthetic/live notice.
- `accommodation`, `tour`, `product`: canonical offers.
- `availability`: bounded relative-day availability used by static demos.
- `quote`: itemized IDR quote.
- `commission`: disclosed simulated or live commercial terms. This is never a ranking input.
- `reservation`, `receipt`: transaction state and a privacy-minimized public receipt.

Every object rejects extra fields. The validator rejects `__proto__`, `prototype`, and `constructor` at every depth.

## Onboarding modes

### 1. Business-owned network (preferred)

The business hosts its own site, agent network, data and actions. Pangandaran Hub requests the exact named network after visitor consent. The business remains the source of truth and can also serve other agentic sites.

### 2. Pangandaran Hub-managed bundle

Pangandaran Hub may host a separate, visibly managed bundle for a business that has no technical staff. The business must retain export, correction and deletion rights. Records use `managedBy: "pangandaran_hub"` and may not be presented as independently hosted.

### 3. CSV or JSON import

A business supplies structured files that are converted to these canonical schemas and validated before publication. CSV conversion is planned after the four-site demo; JSON is supported first.

### 4. Authorized connector

A production adapter may read a booking system, API, database or MCP service with the business's authorization. Credentials remain server-side and never enter browser code, manifests or published networks.

Website extraction is a last resort. It requires explicit authorization, is brittle, and cannot safely establish live inventory by itself.

## Replacing demo records

A synthetic record becomes live only when:

1. the business authorizes it;
2. provenance no longer says `demo-fixture`;
3. `verifiedByBusiness` reflects actual verification;
4. `updatedAt` and `validUntil` have a real freshness policy;
5. photos and marks are licensed;
6. the same schema tests pass;
7. the interface removes the synthetic label only for verified records.

## Licence

Apache License 2.0. See `LICENSE`.
