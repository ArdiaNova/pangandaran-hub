const date = (description) => ({ type: "string", format: "date", description });
export const emptySchema = { type: "object", properties: {}, additionalProperties: false };
export const stayProperties = {
  check_in: date("Check-in date as YYYY-MM-DD."),
  check_out: date("Check-out date as YYYY-MM-DD."),
  party_size: { type: "integer", minimum: 1, maximum: 20, description: "Number of guests." },
  accessibility_needs: { type: "array", minItems: 0, maxItems: 8, items: { type: "string", maxLength: 120 }, description: "Functional needs stated by the visitor. Default empty." },
};
export const availabilitySchema = {
  type: "object", additionalProperties: false,
  required: ["check_in", "check_out", "party_size"],
  properties: stayProperties,
};
export const quoteSchema = {
  type: "object", additionalProperties: false,
  required: ["check_in", "check_out", "party_size"],
  properties: {
    ...stayProperties,
    accommodation_budget_idr: { type: "integer", minimum: 0, maximum: 1000000000, description: "Accommodation budget in IDR." },
  },
};
