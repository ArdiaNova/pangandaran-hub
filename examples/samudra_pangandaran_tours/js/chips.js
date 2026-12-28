// The three Quick Try chips and what a click does.
import { addDays, localToday } from "./safety.js";

/**
 * Each chip shows `label`, which is also its sample query in the manifest. The prompt it sends
 * adds the date and party size the label leaves out, so one click runs the whole flow with no
 * follow-up question. `relativeDay` picks the date from conditions.json: 1 is tomorrow, 2 is a
 * high-tide day, 3 is a clear evening.
 */
export const CHIPS = [
  {
    label: "Full-day family tour for 4 tomorrow morning",
    relativeDay: 1,
    prompt: (date) => `Full-day family tour for 4 tomorrow morning, on ${date}.`,
  },
  {
    label: "Half-day surf & river trip with high-tide safety check",
    relativeDay: 2,
    prompt: (date) => `Half-day surf & river trip with high-tide safety check, for 2 people on ${date}.`,
  },
  {
    label: "Relaxed sunset + nature walk under Rp 1,000,000",
    relativeDay: 3,
    prompt: (date) => `Relaxed sunset + nature walk under Rp 1,000,000, for 2 people on ${date}, no water activities.`,
  },
];

export function chipDate(chip, today = localToday()) {
  return addDays(today, chip.relativeDay);
}

export function chipPrompt(chip, today = localToday()) {
  return chip.prompt(chipDate(chip, today));
}

/** Decides what a chip click does. The DOM and the runtime are passed in, so tests need neither. */
export class ChipController {
  constructor({ hasKey, submit, openSettings, today = localToday }) {
    Object.assign(this, { hasKey, submit, openSettings, today });
    this.pending = null;
    this.running = false;
  }

  /** Returns "submitted", "needs-key" or "busy". */
  click(chip) {
    if (this.running) return "busy";
    const prompt = chipPrompt(chip, this.today());
    if (!this.hasKey()) {
      this.pending = prompt;
      this.openSettings();
      return "needs-key";
    }
    this.submit(prompt);
    return "submitted";
  }

  /** Call after the visitor saves a key: sends the prompt a chip kept. */
  keySaved() {
    if (!this.pending || this.running) return false;
    const prompt = this.pending;
    this.pending = null;
    this.submit(prompt);
    return true;
  }

  setRunning(running) {
    this.running = running;
  }
}

/** Builds the chip buttons. Returns a function that enables or disables them all. */
export function renderChips(container, controller) {
  const buttons = CHIPS.map((chip) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = chip.label;
    button.addEventListener("click", () => controller.click(chip));
    return button;
  });
  container.replaceChildren(...buttons);
  return (disabled) => {
    controller.setRunning(disabled);
    for (const b of buttons) b.disabled = disabled;
  };
}
