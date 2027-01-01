import { hostilePressure } from './offers/neighborThreat.js';

// Kada premijer pravi budzet (REQ-SW-412): prvi i redovan ciklus, vanredni okidaci i zakljucavanje GM-a.
const DEFICIT_TRIGGER_GAP = 2;
// Opasnost se naglo promijenila kad se vjerovatnoća poraza od prošlog budžeta pomjeri za ovoliko (REQ-SW-1528).
const THREAT_SENSITIVITY = 0.15;

const SIGNATURE_TRIGGERS = Object.freeze([
  { field: 'enemies', label: 'početak ili kraj rata' },
  { field: 'capitalHeld', label: 'promjena držaoca glavnog grada' },
  { field: 'unMeasures', label: 'nove ili ukinute UN mjere' },
  { field: 'obligations', label: 'nove ili završene obaveze' },
  { field: 'premierId', label: 'novi premijer' },
  { field: 'armies', label: 'nova ili rasformirana vojska' }
]);

function eventTriggers(previous, signature) {
  if (!previous) return [];
  return SIGNATURE_TRIGGERS.filter((entry) => String(previous[entry.field] ?? '') !== String(signature[entry.field] ?? ''))
    .map((entry) => entry.label);
}

// threat = { own, neighbors: [{ id, relation, strength, enemy }] } sada i pri prošlom budžetu. Razdvaja promjenu odnosa od
// naoružavanja susjeda; kad se smiri, i to je razlog za novi budžet.
function resolveThreatTrigger(before, now) {
  if (!before?.neighbors || !now?.neighbors) return null;
  const change = hostilePressure(now.neighbors, now.own) - hostilePressure(before.neighbors, before.own);
  if (Math.abs(change) < THREAT_SENSITIVITY) return null;
  if (change < 0) return 'opasnost je naglo opala';
  const earlier = new Map(before.neighbors.map((entry) => [entry.id, entry.strength]));
  const sameArmies = now.neighbors.map((entry) => ({ ...entry, strength: earlier.get(entry.id) ?? entry.strength }));
  const byRelations = hostilePressure(sameArmies, now.own) - hostilePressure(before.neighbors, before.own);
  return byRelations >= change / 2 ? 'odnosi sa susjedima su se naglo pogoršali' : 'neprijateljski susjed se naglo naoružava';
}

// cycle = { lastRegularTurn, lastCycleTurn, signature } ili null; signals = { signature, deficitPots: [oznake] };
// overrideUntil = potez do kojeg GM drzi procente (null kada nema zakljucavanja).
// Vraca { due, regular, trigger, apply, locked }.
function resolveBudgetTrigger({ cycle, signals, params, turnNumber, overrideUntil }) {
  const locked = overrideUntil !== null && overrideUntil !== undefined && turnNumber < overrideUntil;
  const result = (regular, trigger) => ({ due: true, regular, trigger, apply: !locked, locked });
  if (!cycle || cycle.lastRegularTurn === null) return result(true, 'prvi budžet vlade');
  if (turnNumber - cycle.lastRegularTurn >= params.cycleTurns) return result(true, 'redovan ciklus');
  if (!params.rebalanceOnEvents) return { due: false, regular: false, trigger: null, apply: false, locked };
  const triggers = eventTriggers(cycle.signature, signals.signature);
  if (signals.deficitPots.length && turnNumber - cycle.lastCycleTurn >= DEFICIT_TRIGGER_GAP) {
    triggers.push(`kasa ne pokriva obaveze (${signals.deficitPots.join(', ')})`);
  }
  const threat = turnNumber - cycle.lastCycleTurn >= DEFICIT_TRIGGER_GAP
    ? resolveThreatTrigger(cycle.signature?.threat, signals.signature.threat) : null;
  if (threat) triggers.push(threat);
  if (!triggers.length) return { due: false, regular: false, trigger: null, apply: false, locked };
  return result(false, `vanredno: ${triggers.join('; ')}`);
}

// Sledeci redovni ciklus: do njega vazi rucno pregazenje.
function resolveNextRegularTurn(cycle, params, turnNumber) {
  if (!cycle || cycle.lastRegularTurn === null) return turnNumber + params.cycleTurns;
  return Math.max(turnNumber + 1, cycle.lastRegularTurn + params.cycleTurns);
}

export { resolveBudgetTrigger, resolveNextRegularTurn, resolveThreatTrigger };
