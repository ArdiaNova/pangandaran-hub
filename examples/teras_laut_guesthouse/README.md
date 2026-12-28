# Teras Laut Guesthouse

A fictional accommodation peer in the Pangandaran Hub Open Local Commerce demonstration. Every room, price and availability record is synthetic. The site takes no payment and creates no room reservation.

The site publishes one agent, `stay_advisor`, and three stateless reads:

- `get_rooms`
- `check_availability`
- `quote_stay`

Its bridge allows only Pangandaran Hub's development origin, `http://127.0.0.1:8090`. Production replaces that exact origin before rebuilding.

## Run

```shell
node skills/agentify-website/scripts/serve_site.mjs examples/teras_laut_guesthouse --port 8091
```

## Check

```shell
cd examples/teras_laut_guesthouse
npm install
npm test
node ../../skills/agentify-website/scripts/build_network.mjs teras_laut_guesthouse.hocon --manifest agent-manifest.json --check
```

## Data ownership

The fixtures use Partner Kit provenance with `sourceType: demo-fixture`, `dataStatus: synthetic`, and `verifiedByBusiness: false`. A live business replaces them only with authorization and a freshness policy.

The bundled Pangandaran coast photograph is `Pantai Pangandaran.jpg` by Hahnsaja, CC BY-SA 4.0, from Wikimedia Commons. See `data/credits.json`.
