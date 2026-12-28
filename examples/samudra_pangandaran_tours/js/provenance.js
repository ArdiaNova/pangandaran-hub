// Public provenance attached to every Samudra result. All current records are synthetic.
export const SAMUDRA_NOTICE = "Fictional business and synthetic prices, conditions, availability and bookings for demonstration. No payment is taken.";

export function samudraSource(dataset) {
  return {
    businessId: "samudra-tours",
    businessName: "Samudra Pangandaran Tours",
    dataset,
    fictionalDemo: true,
    notice: SAMUDRA_NOTICE,
    provenance: {
      ownerBusinessId: "samudra-tours",
      sourceType: "demo-fixture",
      sourceUrl: null,
      version: "demo-contract-v1",
      updatedAt: "2026-12-27T00:00:00Z",
      validUntil: null,
      dataStatus: "synthetic",
      managedBy: "pangandaran_hub",
      verifiedByBusiness: false,
    },
  };
}
