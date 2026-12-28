// The three peer businesses and their exact development origins (contracts.md section 3).
// Production replaces these origins here, in the .hocon and in agent-manifest.json together;
// a test keeps the three in step.
export const PEERS = {
  stay: { id: "teras-laut", name: "Teras Laut Guesthouse", origin: "https://teraslautguesthouse.vercel.app", network: "teras_laut_guesthouse" },
  tour: { id: "samudra-tours", name: "Samudra Pangandaran Tours", origin: "https://samudrapangandarantours.vercel.app", network: "samudra_pangandaran_tours" },
  gifts: { id: "pesisir-karya", name: "Pesisir Karya UMKM Collective", origin: "https://pesisirkaryaumkm.vercel.app", network: "pesisir_karya_umkm" },
};
// The one address the three businesses accept calls from. Opening this site at any other
// address (for example http://localhost:8090) makes every business refuse it.
export const HUB_ORIGIN = "https://pangandaran-hub.vercel.app";
export const peerNetworkUrl = (peer) => `${peer.origin}/${peer.network}`;
