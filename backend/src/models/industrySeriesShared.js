// Zajednicki alati za serije statistike marketa i kompanija (REQ-SW-182).
const ROLLING_TURNS = 4;
const FINANCING_ENTRY_TYPES = new Set(['credit_draw', 'credit_repay', 'initial_capital', 'gm_adjustment']);

function toNumberOrNull(value) {
  return value === null || value === undefined ? null : Number(value);
}

// Map "turn|kljuc|vrsta" -> { quantity, value } iz zbirova dogadjaja.
function indexEventTotals(rows) {
  const index = new Map();
  rows.forEach((row) => {
    const entry = { quantity: Number(row.quantity ?? 0), value: Number(row.value ?? 0) };
    [`${row.turn}|c${row.company_id}|${row.event_type}`, `${row.turn}|k${row.category}|${row.event_type}`,
      `${row.turn}|c${row.company_id}|k${row.category}|${row.event_type}`, `${row.turn}|all|${row.event_type}`]
      .forEach((key) => {
        const current = index.get(key) ?? { quantity: 0, value: 0 };
        index.set(key, { quantity: current.quantity + entry.quantity, value: current.value + entry.value });
      });
  });
  return index;
}

function readEvent(index, turn, scope, eventType) {
  return index.get(`${turn}|${scope}|${eventType}`) ?? { quantity: 0, value: 0 };
}

// Zbir poslednja 4 poteza (ukljucujuci turn) za dati opseg i vrstu dogadjaja.
function rollingEvent(index, turn, scope, eventType) {
  let quantity = 0;
  let value = 0;
  for (let offset = 0; offset < ROLLING_TURNS; offset += 1) {
    const entry = readEvent(index, turn - offset, scope, eventType);
    quantity += entry.quantity;
    value += entry.value;
  }
  return { quantity, value };
}

function indexByTurn(rows, keyOf) {
  return new Map(rows.map((row) => [`${row.turn_number}|${keyOf(row)}`, row]));
}

export { FINANCING_ENTRY_TYPES, ROLLING_TURNS, indexByTurn, indexEventTotals, readEvent, rollingEvent, toNumberOrNull };
