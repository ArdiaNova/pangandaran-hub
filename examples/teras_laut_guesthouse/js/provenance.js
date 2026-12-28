export const DEMO_NOTICE = "Fictional business and synthetic prices and availability for demonstration. No payment is taken.";
export function terasSource(dataset) {
  return {
    businessId: "teras-laut", businessName: "Teras Laut Guesthouse", dataset,
    fictionalDemo: true, notice: DEMO_NOTICE,
    provenance: {
      ownerBusinessId: "teras-laut", sourceType: "demo-fixture", sourceUrl: null,
      version: "demo-contract-v1", updatedAt: "2026-12-27T00:00:00Z", validUntil: null,
      dataStatus: "synthetic", managedBy: "pangandaran_hub", verifiedByBusiness: false,
    },
  };
}
