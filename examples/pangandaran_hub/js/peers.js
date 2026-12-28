// The three peer businesses and their exact development origins (contracts.md section 3).
// Production replaces these origins here, in the .hocon and in agent-manifest.json together;
// a test keeps the three in step.
export const PEERS = {
  stay: { id: "teras-laut", name: "Teras Laut Guesthouse", origin: "http://127.0.0.1:8091", network: "teras_laut_guesthouse" },
  tour: { id: "samudra-tours", name: "Samudra Pangandaran Tours", origin: "http://127.0.0.1:8092", network: "samudra_pangandaran_tours" },
  gifts: { id: "pesisir-karya", name: "Pesisir Karya UMKM Collective", origin: "http://127.0.0.1:8093", network: "pesisir_karya_umkm" },
};
// The one address the three businesses accept calls from. Opening this site at any other
// address (for example http://localhost:8090) makes every business refuse it.
export const HUB_ORIGIN = "http://127.0.0.1:8090";
export const peerNetworkUrl = (peer) => `${peer.origin}/${peer.network}`;
