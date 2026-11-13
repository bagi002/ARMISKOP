// Elitnost jedinice (REQ-SW-489): 4 nivoa; elitnije jedinice prve dobijaju novo naoruzanje i mogu
// uzeti jace naoruzanje iz manje elitnih jedinica.
const UNIT_ELITE_LEVELS = Object.freeze([
  Object.freeze({ level: 1, label: 'Redovna' }),
  Object.freeze({ level: 2, label: 'Veteranska' }),
  Object.freeze({ level: 3, label: 'Elitna' }),
  Object.freeze({ level: 4, label: 'Gardijska' })
]);
const DEFAULT_ELITE_LEVEL = 1;
const MAX_ELITE_LEVEL = UNIT_ELITE_LEVELS.length;

function isEliteLevel(value) {
  const level = Number(value);
  return Number.isInteger(level) && level >= DEFAULT_ELITE_LEVEL && level <= MAX_ELITE_LEVEL;
}

function normalizeEliteLevel(value) {
  return isEliteLevel(value) ? Number(value) : DEFAULT_ELITE_LEVEL;
}

function resolveEliteLabel(value) {
  return UNIT_ELITE_LEVELS[normalizeEliteLevel(value) - 1].label;
}

// entries: [{ room, eliteLevel, quantity }]; puni nivo po nivo od najelitnijeg, u nivou ravnomjerno
// do slobodnog mjesta. Mijenja quantity u entries i vraca ostatak koji nije stao.
function fillByEliteTiers(entries, totalQuantity) {
  let remaining = Math.max(0, Math.floor(Number(totalQuantity) || 0));
  for (let level = MAX_ELITE_LEVEL; level >= DEFAULT_ELITE_LEVEL && remaining > 0; level -= 1) {
    let open = entries.filter((entry) => normalizeEliteLevel(entry.eliteLevel) === level && entry.room - entry.quantity > 0);
    while (remaining > 0 && open.length > 0) {
      const share = Math.max(1, Math.floor(remaining / open.length));
      for (const entry of open) {
        const take = Math.min(share, entry.room - entry.quantity, remaining);
        entry.quantity += take;
        remaining -= take;
        if (remaining === 0) break;
      }
      open = open.filter((entry) => entry.room - entry.quantity > 0);
    }
  }
  return remaining;
}

export { DEFAULT_ELITE_LEVEL, MAX_ELITE_LEVEL, UNIT_ELITE_LEVELS, fillByEliteTiers, isEliteLevel, normalizeEliteLevel, resolveEliteLabel };
