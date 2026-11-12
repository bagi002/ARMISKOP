// Kada premijer pravi budzet (REQ-SW-412): prvi i redovan ciklus, vanredni okidaci i zakljucavanje GM-a.
const DEFICIT_TRIGGER_GAP = 2;

const SIGNATURE_TRIGGERS = Object.freeze([
  { field: 'enemies', label: 'pocetak ili kraj rata' },
  { field: 'capitalHeld', label: 'promjena drzaoca glavnog grada' },
  { field: 'unMeasures', label: 'nove ili ukinute UN mjere' },
  { field: 'obligations', label: 'nove ili zavrsene obaveze' },
  { field: 'premierId', label: 'novi premijer' },
  { field: 'armies', label: 'nova ili rasformirana vojska' }
]);

function eventTriggers(previous, signature) {
  if (!previous) return [];
  return SIGNATURE_TRIGGERS.filter((entry) => String(previous[entry.field] ?? '') !== String(signature[entry.field] ?? ''))
    .map((entry) => entry.label);
}

// cycle = { lastRegularTurn, lastCycleTurn, signature } ili null; signals = { signature, deficitPots: [oznake] };
// overrideUntil = potez do kojeg GM drzi procente (null kada nema zakljucavanja).
// Vraca { due, regular, trigger, apply, locked }.
function resolveBudgetTrigger({ cycle, signals, params, turnNumber, overrideUntil }) {
  const locked = overrideUntil !== null && overrideUntil !== undefined && turnNumber < overrideUntil;
  const result = (regular, trigger) => ({ due: true, regular, trigger, apply: !locked, locked });
  if (!cycle || cycle.lastRegularTurn === null) return result(true, 'prvi budzet vlade');
  if (turnNumber - cycle.lastRegularTurn >= params.cycleTurns) return result(true, 'redovan ciklus');
  if (!params.rebalanceOnEvents) return { due: false, regular: false, trigger: null, apply: false, locked };
  const triggers = eventTriggers(cycle.signature, signals.signature);
  if (signals.deficitPots.length && turnNumber - cycle.lastCycleTurn >= DEFICIT_TRIGGER_GAP) {
    triggers.push(`kasa ne pokriva obaveze (${signals.deficitPots.join(', ')})`);
  }
  if (!triggers.length) return { due: false, regular: false, trigger: null, apply: false, locked };
  return result(false, `vanredno: ${triggers.join('; ')}`);
}

// Sledeci redovni ciklus: do njega vazi rucno pregazenje.
function resolveNextRegularTurn(cycle, params, turnNumber) {
  if (!cycle || cycle.lastRegularTurn === null) return turnNumber + params.cycleTurns;
  return Math.max(turnNumber + 1, cycle.lastRegularTurn + params.cycleTurns);
}

export { resolveBudgetTrigger, resolveNextRegularTurn };
