# Pesisir Karya UMKM Collective

A fictional local-products peer in the Pangandaran Hub Open Local Commerce demonstration. Every producer, product, price, stock count, pickup and reservation is synthetic. No payment is taken.

The site publishes:

- `gift_advisor`: filters products and finds a route-compatible pickup.
- `order_reconciler`: creates one simulated pickup reservation and resolves an unknown outcome without repeating the write.

Shared actions are limited to Pangandaran Hub's exact development origin (`http://127.0.0.1:8090`).

## Run and check

```shell
node skills/agentify-website/scripts/serve_site.mjs examples/pesisir_karya_umkm --port 8093
cd examples/pesisir_karya_umkm
npm install
npm test
node ../../skills/agentify-website/scripts/build_network.mjs pesisir_karya_umkm.hocon --manifest agent-manifest.json --check
```

## Safety of product information

Ingredient and listed-allergen fields are synthetic and may be incomplete. Absence from a list is never presented as proof of safety. Reservations are idempotent and use `DEMO-PK-` references.

The bundled Citumang photograph is by M.M. Minderhoud (Michiel1972), CC BY-SA 3.0, from Wikimedia Commons. See `data/credits.json`.
