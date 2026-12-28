// The two fixed Instant Demo prompts. The scripted model answers only these and refuses
// everything else, pointing the visitor to Live AI mode.
export const DEMO_PROMPT = "Run the Instant Demo: a two-night stay for 4 people with a safe full-day tour and peanut-free local gifts under Rp 2,000,000.";
export const DEMO_RESERVE_PROMPT = "Reserve the gift pickup now. Instant Demo: simulate a lost reply after the order is saved.";
export const DEMO_LABEL = "Scripted local demo — no LLM or external API used";
export const DEMO_MODEL = "deterministic-demo-v1";

export const isDemoPrompt = (text) => typeof text === "string" && text.trim().startsWith("Run the Instant Demo");
export const isDemoReservePrompt = (text) => typeof text === "string" && text.trim().startsWith("Reserve the gift pickup now. Instant Demo");
