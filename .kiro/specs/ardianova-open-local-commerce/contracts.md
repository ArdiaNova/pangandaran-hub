# Frozen Demo Contracts: ArdiaNova Open Local Commerce

Version: `demo-contract-v1`

Changes after implementation starts require an explicit migration note and matching test updates.

## 1. Fictional identities

| ID | Name | Type | Status |
| --- | --- | --- | --- |
| `ardianova-local` | ArdiaNova Local Concierge | Coordinator | Fictional demo service |
| `teras-laut` | Teras Laut Guesthouse | Accommodation peer | Fictional business |
| `samudra-tours` | Samudra Pangandaran Tours | Tour peer | Fictional business |
| `pesisir-karya` | Pesisir Karya UMKM Collective | Gift/snack peer | Fictional collective and producers |

Required notice on every site:

> Fictional business and synthetic prices, availability, conditions, stock and reservations for demonstration. No payment is taken.

## 2. Visual direction

- **ArdiaNova:** midnight/navy, warm gold and clean evidence panels; premium but transparent coordinator.
- **Teras Laut:** warm sand, sea-glass teal and quiet residential photography; welcoming stay advisor.
- **Samudra Tours:** deep ocean, coral accent and action photography; safety-first coastal operator.
- **Pesisir Karya:** natural indigo, terracotta and woven-pattern accents; producer-focused local collective.

All identities remain fictional. No real logo or trade dress is copied.

## 3. Development origins

| Site | Local origin |
| --- | --- |
| ArdiaNova | `http://127.0.0.1:8090` |
| Teras Laut | `http://127.0.0.1:8091` |
| Samudra Tours | `http://127.0.0.1:8092` |
| Pesisir Karya | `http://127.0.0.1:8093` |

Production origins remain placeholders until hosting accounts/projects are selected. No generated production file is written with a guessed domain.

## 4. Fixed Instant Demo request

```json
{
  "checkInRelativeDay": 2,
  "nights": 2,
  "partySize": 4,
  "tourLength": "full-day",
  "packageBudgetIdr": 2000000,
  "accommodationBudgetIdr": 900000,
  "tourBudgetIdr": 600000,
  "giftBudgetIdr": 300000,
  "tourPreferences": ["nature", "water", "sunset"],
  "excludedIngredients": ["peanut"],
  "listedAllergenPreferences": ["peanut"],
  "minShelfLifeDays": 7,
  "avoidFragile": true
}
```

Expected package fixtures:

```text
Teras Laut stay quote             Rp   850,000
Samudra safety-checked tour       Rp   400,000
Pesisir Karya gift bundle         Rp   245,000
ArdiaNova coordination fee        Rp    25,000
------------------------------------------------
Traveler total                    Rp 1,520,000
Package budget                    Rp 2,000,000
Remaining                         Rp   480,000
```

The implementation must calculate these values; agents and tests must not hard-code the combined result.

## 5. Demo commercial fixtures

```json
{
  "coordinationFeeIdr": 25000,
  "commissions": {
    "teras-laut": { "ratePct": 5, "basis": "selected-line-gross", "simulated": true },
    "samudra-tours": { "ratePct": 7, "basis": "selected-line-gross", "simulated": true },
    "pesisir-karya": { "ratePct": 3, "basis": "selected-line-gross", "simulated": true }
  }
}
```

Expected disclosed amounts:

```text
Teras commission                  Rp 42,500
Samudra commission                Rp 28,000
Pesisir commission               Rp  7,350
Commission total                  Rp 77,850
ArdiaNova revenue incl. fee       Rp 102,850
Peer gross lines                  Rp 1,495,000
Peer net after commission         Rp 1,417,150
```

Commission is deducted from peer gross for the simulated economics. It is never added to the traveler total a second time.

## 6. Recommendation score

Default visible weights:

| Criterion | Max points |
| --- | ---: |
| Availability / stock | 30 |
| Budget fit | 25 |
| Route and pickup convenience | 20 |
| Visitor preferences | 15 |
| Accessibility / carry constraints | 10 |
| **Total** | **100** |

Forbidden ranking inputs:

- commission rate;
- commission amount;
- coordination fee;
- sponsored payment;
- ArdiaNova revenue.

Ties resolve by lower traveler price, then stable business ID. Commission is forbidden as a tie-breaker.

## 7. Common provenance

```js
{
  ownerBusinessId: string,
  sourceType: "demo-fixture" | "business-network" | "managed" | "csv" | "api" | "database",
  sourceUrl: string | null,
  version: string,
  updatedAt: string,
  validUntil: string | null,
  dataStatus: "synthetic" | "live" | "stale",
  managedBy: "business" | "ardianova",
  verifiedByBusiness: boolean
}
```

All demo records use:

```json
{
  "sourceType": "demo-fixture",
  "sourceUrl": null,
  "version": "demo-contract-v1",
  "validUntil": null,
  "dataStatus": "synthetic",
  "managedBy": "ardianova",
  "verifiedByBusiness": false
}
```

## 8. Exact peer request contracts

All object schemas set `additionalProperties: false`.

### Teras Laut

```js
{
  checkIn: "YYYY-MM-DD",
  checkOut: "YYYY-MM-DD",
  partySize: integer 1..20,
  accessibilityNeeds: string[0..8],
  accommodationBudgetIdr: integer >= 0
}
```

### Samudra Tours

```js
{
  date: "YYYY-MM-DD",
  partySize: integer 1..50,
  tourLength: "half-day" | "full-day" | "two-day",
  tourBudgetIdr: integer >= 0,
  preferences: ("sunrise" | "sunset" | "water" | "nature")[]
}
```

### Pesisir Karya

```js
{
  date: "YYYY-MM-DD",
  itinerary: [{
    spotId: string,
    start: "HH:MM",
    end: "HH:MM",
    day: 1 | 2
  }],
  partySize: integer 1..50,
  giftBudgetIdr: integer >= 0,
  excludedIngredients: string[0..20],
  listedAllergenPreferences: string[0..20],
  minShelfLifeDays: integer 0..365,
  avoidFragile: boolean
}
```

## 9. Forbidden peer fields

The following names and semantic equivalents are rejected at the ArdiaNova boundary:

```text
apiKey, key, token, authorization, providerUrl, model,
name, email, phone, address, payment, card,
roomBookingRef, tourBookingRef, orderRef,
conversation, history, prompt, privateContext, sly_data,
otherPeerReceipt, commissionRate, commissionAmount
```

Only the Pesisir-owned reservation window may collect a short pickup name. That value stays on Pesisir origin and is absent from ArdiaNova's proof panel.

## 10. Synthetic gift bundle fixture

Target bundle:

| Product | Qty | Unit IDR | Line IDR | Min shelf life |
| --- | ---: | ---: | ---: | ---: |
| Banana chips family pack | 1 | 65,000 | 65,000 | 30 days |
| Coconut sugar cookies | 2 | 55,000 | 110,000 | 14 days |
| Small woven keepsake pouch | 1 | 70,000 | 70,000 | not food |
| **Total** | | | **245,000** | **14 days for foods** |

The products list no peanut ingredient in the synthetic catalogue. UI warning:

> Ingredient lists are simulated and may be incomplete. Absence from this list is not proof that a product is allergen-safe.

Pickup fixture:

```json
{
  "id": "pantai-barat-coop-counter",
  "name": "Pantai Barat Cooperative Counter",
  "nearSpotIds": ["pantai-barat", "cagar-alam"],
  "opens": "09:00",
  "closes": "18:30",
  "pickupDurationMin": 10,
  "fictionalDemo": true
}
```

The migrated high-tide tour must finish at Pantai Barat by 18:18 so this pickup is valid.

## 11. High-tide fixture migration

The Samudra copy changes relative day `+2` so the condition slot covering the planned Pantai Timur water activity exceeds `highTideLevelM`. The original ArdiaNova fixture remains unchanged.

Expected result:

```text
Pantai Timur watersports → beachfront seafood warung stop
Reason includes tide level value and threshold
Safety status: checked
Tour total: Rp 400,000 for party of four, no transport
```

Any changed expected total requires updating this contract before implementation proceeds.

## 12. Transaction contract

Pesisir reservation inputs:

```js
{
  requestId: string,
  idempotencyKey: string,
  bundleId: string,
  items: [{ productId, qty, expectedUnitIdr }],
  pickupLocationId: string,
  pickupDate: "YYYY-MM-DD",
  expectedTotalIdr: 245000,
  pickupName: string,
  simulateTimeoutAfterCommit: boolean // accepted only in explicit Instant Demo context
}
```

Status read inputs:

```js
{ requestId: string }
```

The public trace exposes `requestId`, state and reference, but not pickup name or raw idempotency key.

## 13. Data replacement policy

A synthetic fixture can be replaced by live data only when:

1. the business authorizes publication;
2. provenance changes from `demo-fixture`;
3. `verifiedByBusiness` reflects actual verification;
4. validity/freshness rules are set;
5. real marks/photos are licensed;
6. tests run against the same canonical schema;
7. the UI removes the synthetic label only for the verified records.
