// Ratno vreme (REQ-SW-305): dok traje bar jedan aktivan rat, vesti o ratu i nabavkama naoruzanja
// dobijaju dodatnu vaznost, pa cesce zavrse na naslovnoj strani nego u miru.
const WARTIME_BONUS = 15;
const WARTIME_TYPES = new Set(['arms_contracts']);

function isWartimeStory(event) {
  return event.category === 'war' || WARTIME_TYPES.has(event.type);
}

function applyWartimeBonus(events, activeWars) {
  if (!(Number(activeWars) > 0)) return events;
  return events.map((event) => (isWartimeStory(event) ? { ...event, importance: event.importance + WARTIME_BONUS } : event));
}

export { WARTIME_BONUS, applyWartimeBonus };
