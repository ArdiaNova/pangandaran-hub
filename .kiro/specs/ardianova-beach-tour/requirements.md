# Requirements Document

## Introduction

ArdiaNova Beach Tour is a coastal tour planning and booking web app for Pangandaran, West Java, Indonesia. It is written in English for international travelers and for the judges of the Devpost Open Agentic Web Challenge. The site publishes a three-agent network as JSON and runs it in the visitor's browser. The agents are an Itinerary and Route agent, a Tide, Weather and Safety agent, and a Pricing and Transport agent. They pass state to each other, and the visitor watches each hand-off in a Live Agent Trace panel. Visitors choose the LLM provider and key, so the operator pays for no model calls.

### Workspace findings

- No ArdiaNova manifest, runtime copy, Groq setup, Settings modal or BYOK code exists yet. The repository's `agentify-website` skill provides the runtime, and its `runtime/` folder holds only a Groq provider preset. The shipped examples default to hosted Otari.
- The site reuses the skill's `runtime/`, `build_network.mjs` and the `examples/harbor_tours_agentified/` structure unchanged. This spec sets Groq as the default for the new site only.
- The site lives in `examples/ardianova_beach_tour/`. The `examples/harbor_tours_agentified/` folder and all other examples are read-only inspiration and are not modified.

### Flagged changes to public manifest and browser runtime

These items are flagged before any editing, as requested.

1. The new site's `agent-manifest.json` sets `llm_router` to Groq and replaces the `sample_queries`, `tags`, `actions.agentTools` and `linking.exports` entries. This is a public file.
2. The new site's `.hocon` source and generated `.network.json` set the Groq default model name and describe the three agents.
3. The Settings modal, Live Agent Trace panel and Quick Try chips are built in the site layer (`site.js` and companions). They read the runtime's trace bus and storage helpers. They do not edit any file in `runtime/`.
4. The runtime keeps a per-tab copy of the key in `sessionStorage` and, on loopback hosts only, mirrors the saved setup to a cookie. These runtime behaviours stay unchanged and are documented in the site README. Everything the site layer writes goes only to `localStorage`.

## Glossary

- **Beach_Tour_Site**: The static web site for ArdiaNova Beach Tour, served from `examples/ardianova_beach_tour/`.
- **Browser_Runtime**: The copy of the agentify-website skill's `runtime/` folder inside the Beach_Tour_Site, which loads the network and runs agents in the browser.
- **Agent_Network**: The three agents defined in the Beach_Tour_Site's `.hocon` source and published as a `.network.json` file.
- **Itinerary_Agent**: The front-man Itinerary and Route agent. It builds a geographically ordered itinerary and delegates to the other two agents.
- **Safety_Agent**: The Tide, Weather and Safety agent. It checks the itinerary against the Conditions_Dataset and swaps risky water activities.
- **Pricing_Agent**: The Pricing and Transport agent. It builds the Price_Estimate and the Booking_Summary.
- **Public_Manifest**: The publicly served `agent-manifest.json`, with its generated `.well-known/` and `agent-mcp.json` discovery files.
- **Network_File**: The published `.network.json` file that describes the Agent_Network.
- **Site_Actions**: The page functions registered in `site-actions.js` and offered to agents as `website_*` tools.
- **Spot**: A destination in the Spot_Catalogue: Pantai Timur, Pantai Barat, Cagar Alam, Green Canyon (Cukang Taneuh), Citumang or Batu Karas.
- **Spot_Catalogue**: The site data file listing each Spot with its area, activities, activity type (water or land), duration, opening hours and travel times to other Spots.
- **Tour_Length**: One of half-day, full-day or two-day.
- **Itinerary**: An ordered list of Spots and activities with start times for one Tour_Length and date.
- **Conditions_Dataset**: The separate JSON file `data/conditions.json` holding simulated tide, weather and surf readings.
- **Risky_Activity**: A water activity that the Safety_Agent rules out under the Safety_Rules for a given time slot.
- **Safety_Rules**: The thresholds in the Conditions_Dataset for high tide, surf height, rain chance and wind that mark a water activity as risky.
- **Safe_Alternative**: A land activity that replaces a Risky_Activity, such as the Cagar Alam nature walk or a local culinary stop.
- **Price_Catalogue**: The site data of IDR prices for boat rental, park entrance tickets, guide fee and transport options.
- **Price_Estimate**: An itemized list of costs in IDR with approximate USD equivalents.
- **USD_Rate**: The fixed IDR-per-USD rate stored in the Price_Catalogue and labeled as an estimate.
- **Booking_Summary**: A simulated booking showing the Itinerary, party size, date, Price_Estimate and a reference code.
- **Transport_Option**: One of no transport, scooter rental, or car charter with driver.
- **Settings_Modal**: The Beach_Tour_Site's dialog for entering a provider key, provider URL and model ID.
- **Live_Agent_Trace_Panel**: The collapsible panel that shows agent hand-offs and tool calls as they happen.
- **Quick_Try_Chip**: A button that submits a fixed demo prompt to the Agent_Network.
- **Provider_Setup**: The visitor's key, provider URL and model ID.
- **Conformance_Checker**: The repository script `conformance/check_site.mjs`.
- **Visitor**: A person using the Beach_Tour_Site in a browser.

## Requirements

### Requirement 1: Brand, locale and visual style

**User Story:** As a traveler, I want a polished dark coastal site in clear English, so that I trust the brand and can use it on my phone.

#### Acceptance Criteria

1. THE Beach_Tour_Site SHALL display the brand name "ArdiaNova Beach Tour".
2. THE Beach_Tour_Site SHALL state that the tours are in Pangandaran, West Java, Indonesia.
3. THE Beach_Tour_Site SHALL write all visitor-facing text in English.
4. THE Beach_Tour_Site SHALL show every price in Indonesian rupiah with the `Rp` prefix and thousands separators, followed by an approximate USD value with the `$` symbol and the label "approx.".
5. THE Beach_Tour_Site SHALL display times in 24-hour Western Indonesia Time (WIB, UTC+7).
6. THE Beach_Tour_Site SHALL use a dark theme with obsidian or charcoal surfaces and gold and silver accents.
7. THE Beach_Tour_Site SHALL lay out its content mobile-first, with no horizontal scrolling at a 360 pixel viewport width.
8. THE Beach_Tour_Site SHALL keep body text at a contrast ratio of at least 4.5:1 against its background.
9. IF the Browser_Runtime fails to load, THEN THE Beach_Tour_Site SHALL still show the Spot_Catalogue, price list and policies, and SHALL show a message that the assistant is unavailable.

### Requirement 2: Spot catalogue

**User Story:** As a traveler, I want to browse the Pangandaran spots, so that I know what each one offers.

#### Acceptance Criteria

1. THE Beach_Tour_Site SHALL hold the Spot_Catalogue in a site data file and not in the Network_File instructions.
2. THE Spot_Catalogue SHALL include the six Spots: Pantai Timur, Pantai Barat, Cagar Alam, Green Canyon (Cukang Taneuh), Citumang and Batu Karas.
3. THE Spot_Catalogue SHALL give each Spot an identifier, name, best time of day, activities, each activity's type (water or land), typical duration in minutes, opening hours and travel time in minutes to every other Spot.
4. THE Spot_Catalogue SHALL describe Pantai Timur for sunrise and watersports, Pantai Barat for sunset and beach time, Cagar Alam for nature and caves, Green Canyon for a riverboat trip, Citumang for body rafting and Batu Karas for relaxed surfing.
5. THE Beach_Tour_Site SHALL render each Spot with its activities, duration and best time of day.
6. IF a Spot lists a travel time that is missing or negative for any other Spot, THEN THE Beach_Tour_Site test suite SHALL fail.

### Requirement 3: Agent network structure

**User Story:** As a judge, I want a real multi-agent network, so that I can see agents collaborating and not one prompt with three labels.

#### Acceptance Criteria

1. THE Agent_Network SHALL define exactly three agents: the Itinerary_Agent, the Safety_Agent and the Pricing_Agent.
2. THE Agent_Network SHALL name the Itinerary_Agent as the front man.
3. THE Itinerary_Agent SHALL list the Safety_Agent and the Pricing_Agent in its `tools`.
4. THE Agent_Network SHALL give each agent a `function.description` and a `function.parameters` JSON schema.
5. THE Agent_Network SHALL give each agent instructions that take facts only from `website_*` tool results and the conversation.
6. THE Agent_Network SHALL give each agent access only to the `website_*` tools it needs.
7. THE Agent_Network SHALL NOT include demo mode, AAOSA or invented spot, condition or price data in any agent's instructions.
8. THE Agent_Network SHALL state in its instructions that bookings are simulated, no payment is taken, and tide and weather data are simulated.

### Requirement 4: Itinerary and Route Agent

**User Story:** As a traveler, I want a sensible route across Pangandaran, so that I do not waste the day in transit.

#### Acceptance Criteria

1. WHEN a visitor sends a request, THE Itinerary_Agent SHALL read the Spot_Catalogue through a Site_Action before it proposes any Spot.
2. WHEN the request states a Tour_Length, THE Itinerary_Agent SHALL build an Itinerary that fits that Tour_Length.
3. IF the request states no Tour_Length, THEN THE Itinerary_Agent SHALL propose a half-day Itinerary and say which assumption it made.
4. THE Itinerary_Agent SHALL order the Spots in an Itinerary so that the total travel time between consecutive Spots is not greater than the total for any other ordering of the same Spots that respects opening hours.
5. WHEN the request mentions sunrise, THE Itinerary_Agent SHALL place Pantai Timur first.
6. WHEN the request mentions sunset, THE Itinerary_Agent SHALL place Pantai Barat last.
7. THE Itinerary_Agent SHALL schedule each Spot within its opening hours.
8. WHEN the request states a party size, a date or a budget in IDR, THE Itinerary_Agent SHALL pass them to the Safety_Agent and the Pricing_Agent.
9. WHEN the Itinerary_Agent has built an Itinerary, THE Itinerary_Agent SHALL hand it to the Safety_Agent before presenting it as final.
10. IF no Itinerary satisfies the request, THEN THE Itinerary_Agent SHALL say which constraint could not be met and offer the closest alternative.

### Requirement 5: Tide, Weather and Safety Agent

**User Story:** As a traveler, I want unsafe water activities replaced with safe ones, so that my tour stays enjoyable and low risk.

#### Acceptance Criteria

1. THE Beach_Tour_Site SHALL hold simulated tide, weather and surf readings in `data/conditions.json`, separate from the code and the Network_File.
2. THE Conditions_Dataset SHALL give each covered date and time slot a tide level and tide state, surf height in meters, rain chance in percent, wind speed and a weather summary.
3. THE Conditions_Dataset SHALL include the Safety_Rules thresholds for high tide, surf height, rain chance and wind.
4. THE Conditions_Dataset SHALL include at least one date with high tide, one with rough surf and one with rain.
5. WHEN the Safety_Agent receives an Itinerary, THE Safety_Agent SHALL read the Conditions_Dataset through a Site_Action for the requested date and each activity's time slot.
6. THE Beach_Tour_Site SHALL decide whether an activity is risky in page code by applying the Safety_Rules, and not in the model.
7. WHEN a water activity is a Risky_Activity, THE Safety_Agent SHALL replace it with a Safe_Alternative.
8. WHEN the Safety_Agent replaces a Risky_Activity, THE Safety_Agent SHALL explain which reading exceeded which threshold.
9. THE Safety_Agent SHALL NOT change an activity that is not a Risky_Activity.
10. WHEN the Safety_Agent has checked an Itinerary, THE Safety_Agent SHALL return the revised Itinerary and a list of the swaps to the Itinerary_Agent.
11. IF the Conditions_Dataset has no reading for the requested date, THEN THE Safety_Agent SHALL say the conditions are unknown, SHALL NOT mark the Itinerary as safety-checked, and SHALL advise the visitor to check local conditions.
12. THE Safety_Agent SHALL state that the conditions are simulated and that visitors must follow local guides and lifeguards.

### Requirement 6: Pricing and Transport Agent

**User Story:** As a traveler, I want a transparent itemized price, so that I know what I will pay before I book.

#### Acceptance Criteria

1. WHEN the Pricing_Agent receives a safety-checked Itinerary, THE Pricing_Agent SHALL build a Price_Estimate through a Site_Action.
2. THE Beach_Tour_Site SHALL compute the Price_Estimate in page code, and not in the model.
3. THE Price_Estimate SHALL itemize boat rental, park entrance tickets, guide fee and the chosen Transport_Option, each with a quantity, unit price in IDR and line total in IDR.
4. THE Price_Estimate SHALL show a total in IDR and an approximate USD total computed with the USD_Rate.
5. THE Price_Estimate SHALL label the USD amounts as estimates and show the USD_Rate used.
6. THE Beach_Tour_Site SHALL offer the Transport_Options: no transport, scooter rental, and car charter with driver.
7. THE Pricing_Agent SHALL charge only for activities in the revised Itinerary, so that a swapped activity is priced as its Safe_Alternative.
8. WHEN the request states a budget in IDR and the total exceeds it, THE Pricing_Agent SHALL say by how much, and SHALL propose a cheaper option.
9. WHEN the visitor chooses to confirm a booking, THE Beach_Tour_Site SHALL show a confirmation dialog with the Itinerary, Price_Estimate and any safety swaps before the action runs.
10. WHEN the visitor confirms, THE Beach_Tour_Site SHALL create a Booking_Summary with a reference code.
11. IF the visitor declines the confirmation dialog, THEN THE Beach_Tour_Site SHALL create no Booking_Summary.
12. IF the Safety_Agent has not checked the current Itinerary, THEN THE Beach_Tour_Site SHALL refuse to create a Booking_Summary and give a reason.
13. THE Beach_Tour_Site SHALL mark booking confirmation as an irreversible Site_Action.
14. THE Beach_Tour_Site SHALL show that no payment is taken and the booking is a simulation.

### Requirement 7: Agent-to-agent state hand-off

**User Story:** As a judge, I want to see state pass from one agent to the next, so that the collaboration is real.

#### Acceptance Criteria

1. THE Itinerary_Agent SHALL pass an Itinerary, date, party size, Tour_Length and budget to the Safety_Agent.
2. THE Safety_Agent SHALL pass a revised Itinerary and swap list to the Pricing_Agent through the Itinerary_Agent.
3. THE Pricing_Agent SHALL return the Price_Estimate and Booking_Summary to the Itinerary_Agent for the final answer.
4. THE Itinerary_Agent SHALL present a final answer that names every swap and the total in IDR.
5. THE Beach_Tour_Site SHALL keep the current Itinerary, swap list and Price_Estimate in page state, so that each Site_Action can check what the previous agent produced.

### Requirement 8: Public manifest and discovery

**User Story:** As an operator of another agentic site such as a guesthouse, I want to discover and query the tour agents, so that my agents can use them.

#### Acceptance Criteria

1. THE Public_Manifest SHALL be served at `agent-manifest.json` in the root of the Beach_Tour_Site.
2. THE Public_Manifest SHALL list one network with `name`, `front_man`, `hocon`, `description`, `tags` and `sample_queries`.
3. THE Network_File SHALL describe all three agents with their capabilities and input schemas.
4. THE Network_File SHALL define for the Itinerary_Agent an input schema with a required `request` string.
5. THE Network_File SHALL define for the Safety_Agent an input schema that requires an `itinerary` and a `date`.
6. THE Network_File SHALL define for the Pricing_Agent an input schema that requires an `itinerary` and a `party_size`, with an optional `transport` and `budget_idr`.
7. THE Public_Manifest SHALL publish the network's export URL in its `linking.exports` entry, so that another site can list it in its `tools`.
8. THE Beach_Tour_Site SHALL serve the Public_Manifest and the Network_File with the CORS header `Access-Control-Allow-Origin: *`.
9. THE Beach_Tour_Site SHALL share only read Site_Actions for Spots, conditions and price estimates with other agent sites through its action bridge.
10. THE Beach_Tour_Site SHALL NOT share booking confirmation Site_Actions with other agent sites.
11. THE Public_Manifest SHALL set `peer_policy` to closed with an empty `allowed_peers` list.
12. THE Beach_Tour_Site SHALL generate the Network_File, `agent-mcp.json`, the `.well-known/` files and the `bridge/` files with the skill's `build_network.mjs`, and not edit them by hand.
13. THE Beach_Tour_Site README SHALL document the network URL, how a guesthouse site lists the network in its `tools`, and the sample queries.
14. THE Public_Manifest and the Network_File SHALL NOT contain any API key or token.

### Requirement 9: Browser runtime integration

**User Story:** As a judge, I want the UI wired to the existing runtime, so that I can see agents run in the browser with no server.

#### Acceptance Criteria

1. THE Beach_Tour_Site SHALL include the skill's `runtime/` folder unchanged.
2. WHEN the page loads, THE Beach_Tour_Site SHALL boot the Browser_Runtime against its own origin and report the result in a status line.
3. THE Beach_Tour_Site SHALL run the Agent_Network in the browser with no site-specific server code.
4. WHEN a visitor submits a message, THE Beach_Tour_Site SHALL run the Itinerary_Agent as the front man.
5. THE Beach_Tour_Site SHALL register its Site_Actions through the Browser_Runtime, and list them in `actions.agentTools` in the Public_Manifest.
6. WHILE the Provider_Setup has no key, THE Beach_Tour_Site SHALL tell the visitor to add a key and SHALL NOT send a model request.
7. THE Beach_Tour_Site SHALL NOT make a network request to any host other than its own origin and the visitor's chosen model provider.

### Requirement 10: Live Agent Trace panel

**User Story:** As a judge, I want to watch agents hand off tasks live, so that I can see Itinerary, then Safety Check, then Pricing.

#### Acceptance Criteria

1. THE Beach_Tour_Site SHALL provide a Live_Agent_Trace_Panel that is collapsible.
2. WHILE an agent run is in progress, THE Live_Agent_Trace_Panel SHALL show each agent hand-off and tool call in order as the Browser_Runtime emits it.
3. WHEN an agent starts, THE Live_Agent_Trace_Panel SHALL show the agent's name and which agent called it.
4. WHEN a tool call ends, THE Live_Agent_Trace_Panel SHALL show its status and duration.
5. THE Live_Agent_Trace_Panel SHALL show the Itinerary_Agent, Safety_Agent and Pricing_Agent steps with distinct labels.
6. IF a tool call or model request fails, THEN THE Live_Agent_Trace_Panel SHALL show the failure with an error message.
7. THE Live_Agent_Trace_Panel SHALL NOT display the visitor's API key.
8. WHEN a new run starts, THE Live_Agent_Trace_Panel SHALL clear the previous run's entries.
9. THE Live_Agent_Trace_Panel SHALL be operable with a keyboard and expose its expanded state to assistive technology.
10. THE Live_Agent_Trace_Panel SHALL read events from the Browser_Runtime's trace bus and SHALL NOT edit any file in `runtime/`.

### Requirement 11: Groq default and bring your own key

**User Story:** As a visitor or judge, I want Groq to work out of the box and to use my own key and model, so that the demo keeps working if a model is retired.

#### Acceptance Criteria

1. THE Public_Manifest SHALL set `llm_router.base_url` and `llm_router.byok_router` to `https://api.groq.com/openai/v1`.
2. THE Network_File SHALL set a default model name that Groq serves and that supports tool calls.
3. THE Beach_Tour_Site SHALL provide a Settings_Modal reachable from a visible button in every page state.
4. THE Settings_Modal SHALL accept an API key, a provider URL and a model ID.
5. THE Settings_Modal SHALL pre-fill the provider URL with the Groq URL.
6. WHERE the visitor enters an OpenAI-compatible provider URL, THE Beach_Tour_Site SHALL send model requests to that URL.
7. WHEN the visitor saves a model ID, THE Beach_Tour_Site SHALL use that model ID for the next request without a page reload.
8. THE Beach_Tour_Site SHALL store the Provider_Setup written by the site layer only in the visitor's browser `localStorage`.
9. THE Beach_Tour_Site SHALL send the key only to the provider URL in the Provider_Setup.
10. THE Beach_Tour_Site SHALL NOT place the key in a URL, a prompt, a Site_Action argument, a trace entry, a log line or a request to the Beach_Tour_Site's own origin.
11. THE Settings_Modal SHALL mask the key field and offer a control that clears the saved Provider_Setup.
12. WHEN a model request fails because the model ID is not found or retired, THE Beach_Tour_Site SHALL tell the visitor to change the model ID in the Settings_Modal.
13. WHEN a model request fails because the key is rejected, THE Beach_Tour_Site SHALL tell the visitor to check the key in the Settings_Modal.
14. THE Settings_Modal SHALL trap keyboard focus while open, close on Escape, and return focus to the button that opened it.
15. THE Beach_Tour_Site README SHALL document that the Browser_Runtime also keeps a per-tab copy of the key in `sessionStorage`, and on loopback hosts a cookie, and that a key with a low spending limit is advised.

### Requirement 12: Quick Try chips

**User Story:** As a judge, I want one-click prompts, so that I can see the full multi-agent flow without typing.

#### Acceptance Criteria

1. THE Beach_Tour_Site SHALL show three Quick_Try_Chips near the chat input.
2. THE Beach_Tour_Site SHALL label the Quick_Try_Chips "Full-day family tour for 4 tomorrow morning", "Half-day surf & river trip with high-tide safety check" and "Relaxed sunset + nature walk under Rp 1,000,000".
3. WHEN a visitor selects a Quick_Try_Chip and the Provider_Setup has a key, THE Beach_Tour_Site SHALL submit the chip's prompt to the Agent_Network without further input.
4. WHEN a visitor selects a Quick_Try_Chip and the Provider_Setup has no key, THE Beach_Tour_Site SHALL open the Settings_Modal and keep the prompt for submission after the key is saved.
5. WHILE an agent run is in progress, THE Beach_Tour_Site SHALL disable the Quick_Try_Chips.
6. THE Beach_Tour_Site SHALL list the same three prompts in `sample_queries` of the Public_Manifest.
7. THE Conditions_Dataset SHALL cover the dates that the chips resolve to, including a high-tide reading for the second chip's date, so that the chip's safety swap is demonstrable.

### Requirement 13: Privacy, safety and conformance

**User Story:** As a judge and a visitor, I want the site to pass the challenge checks and handle my data carefully, so that I can trust it.

#### Acceptance Criteria

1. THE Beach_Tour_Site SHALL pass `conformance/check_site.mjs` with `Result: PASS`.
2. THE Beach_Tour_Site SHALL pass `build_network.mjs --check` with no errors.
3. THE Beach_Tour_Site SHALL NOT ask the visitor for a password or payment card details.
4. THE Beach_Tour_Site SHALL state that the visitor's messages and the page data the agents read go to the visitor's chosen model provider.
5. THE Beach_Tour_Site SHALL render model output as text and SHALL NOT insert it as HTML.
6. WHEN a visitor supplies text containing HTML or script, THE Beach_Tour_Site SHALL display it as inert text.
7. THE Beach_Tour_Site SHALL NOT modify any file outside `examples/ardianova_beach_tour/`, other than documentation that lists the site.
