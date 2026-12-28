# Outcome Ledger

A small state machine a caller keeps for each irreversible action it asks a business site to
perform. It exists for one case: the business saved the order, but the reply never reached the
caller. The caller must then report **unknown**, never repeat the write, and settle the question
with a read.

Source: `js/outcome-ledger.js` (the ledger) and `js/order-service.js` (the store-side service).
Vectors: `docs/outcome-ledger.vectors.json`, run by `tests/vectors.test.mjs`.

## States

`proposed` → `visitor_confirmed` → `committed`, or `unknown` → `reconciled`. A visitor can also
end an entry as `declined` from `proposed` or `unknown`.

| From | Legal next states |
| --- | --- |
| `proposed` | `visitor_confirmed`, `declined` |
| `visitor_confirmed` | `committed`, `unknown` |
| `unknown` | `reconciled`, `declined` |
| `committed`, `declined`, `reconciled` | none |

Any other transition throws `Illegal outcome transition`.

## Rules

1. One entry per `requestId`. The ledger stores a hash of the idempotency key, never the key.
2. `visitor_confirmed` adds one to `attemptCount`. The write is attempted once.
3. A timeout or lost reply moves the entry to `unknown`. The caller shows "unknown" and does not
   send the write again.
4. The caller resolves `unknown` with a read-only status call by `requestId`. If the order is
   found, the entry becomes `reconciled` and keeps the order reference. If it is not found, the
   entry stays `unknown`.
5. The store treats the idempotency key as the identity of an order. The same key under a new
   `requestId` returns the existing order and creates nothing.
6. The business owns the order. The ledger is the caller's record of what it knows.

## Use it

```js
import { OutcomeLedger } from "./js/outcome-ledger.js";
const ledger = new OutcomeLedger();
ledger.propose({ requestId, idempotencyKeyHash, action: "reserve", origin, amountIdr });
ledger.confirmed(requestId);                 // about to send the one write
// reply received:  ledger.committed(requestId, receipt)
// reply lost:      ledger.unknown(requestId, error)  then, after a status read:
//                  ledger.reconciled(requestId, receipt)
```

## Test vectors

`docs/outcome-ledger.vectors.json` lists every legal transition, the shortest path to reach each
state, and three scenarios against the store service: a normal commit, a reply lost after the
order is saved, and a repeated idempotency key. All data is fictional.
