import { addDays, daysBetween, localDateText } from "./date.js";

function normalize(text) { return String(text).trim().toLowerCase(); }

export function concreteAvailability(room, today = localDateText()) {
  return room.availableRelativeDays.map((day) => addDays(today, day));
}

export function checkRoom({ room, checkIn, checkOut, partySize, accessibilityNeeds = [], today }) {
  const nights = daysBetween(checkIn, checkOut);
  if (nights < 1 || nights > 14) return { available: false, reason: "Stay must be 1 to 14 nights." };
  if (!Number.isInteger(partySize) || partySize < 1 || partySize > 20) return { available: false, reason: "Party size must be 1 to 20." };
  const availableDates = new Set(concreteAvailability(room, today));
  const missingDates = Array.from({ length: nights }, (_, index) => addDays(checkIn, index)).filter((date) => !availableDates.has(date));
  if (missingDates.length) return { available: false, reason: `No synthetic availability for ${missingDates.join(", ")}.`, missingDates };
  const needed = Math.ceil(partySize / room.capacity);
  if (needed > room.quantity) return { available: false, reason: `Only ${room.quantity} room(s) of this type are available; ${needed} are needed.` };
  const offered = room.accessibility.map(normalize);
  const unmetAccessibility = accessibilityNeeds.filter((need) => !offered.some((fact) => fact.includes(normalize(need))));
  if (unmetAccessibility.length) return { available: false, reason: `Accessibility needs not confirmed: ${unmetAccessibility.join(", ")}.`, unmetAccessibility };
  return { available: true, nights, roomQty: needed };
}

export function quoteRoom({ room, checkIn, checkOut, partySize, accessibilityNeeds = [], budgetIdr, today }) {
  const check = checkRoom({ room, checkIn, checkOut, partySize, accessibilityNeeds, today });
  if (!check.available) return { roomId: room.id, roomName: room.name, ...check };
  const totalIdr = check.roomQty * check.nights * room.nightlyIdr;
  const overBudgetIdr = Number.isFinite(budgetIdr) ? Math.max(0, totalIdr - budgetIdr) : 0;
  return {
    roomId: room.id, roomName: room.name, available: true,
    checkIn, checkOut, nights: check.nights, partySize, roomQty: check.roomQty,
    nightlyIdr: room.nightlyIdr, totalIdr, overBudgetIdr,
    assumptions: ["Synthetic room availability.", `${check.roomQty} room(s) for ${partySize} guest(s).`],
  };
}

export function quoteStay({ rooms, checkIn, checkOut, partySize, accessibilityNeeds = [], budgetIdr, today }) {
  const options = rooms.map((room) => quoteRoom({ room, checkIn, checkOut, partySize, accessibilityNeeds, budgetIdr, today }));
  const available = options.filter((option) => option.available).sort((a, b) => a.totalIdr - b.totalIdr || a.roomId.localeCompare(b.roomId));
  return {
    checkIn, checkOut, partySize,
    options,
    recommended: available[0] ?? null,
    unmet: available.length ? [] : ["No room option meets every date, capacity and accessibility constraint."],
  };
}
