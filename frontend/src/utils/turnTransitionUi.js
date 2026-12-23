import { summarizeHud } from './gameShellUi.js';

// Prelazni ekran poteza (REQ-SW-577): "POTEZ 13 · April 1967" i do 5 kljucnih promjena mojih drzava (GM: svih).
const TURN_TRANSITION_MS = 2600;
const CHRONICLE_OPENED_EVENT = 'armiskop:chronicle-opened';
const CHRONICLE_SELECTOR = '.chronicle-modal';

function announceChronicleOpened() {
  globalThis.dispatchEvent?.(new CustomEvent(CHRONICLE_OPENED_EVENT));
}
const MAX_CHANGES = 5;
const SKIP_KEYS = new Set(['Enter', 'Escape', ' ']);

const METRICS = Object.freeze([
  { key: 'startingBudgetEur', label: 'Budžet', unit: 'EUR' },
  { key: 'territoryKm2', label: 'Teritorija', unit: 'km²' },
  { key: 'points', label: 'Vojna snaga', unit: 'poena' },
  { key: 'soldierCount', label: 'Vojnici', unit: '' }
]);

function countedStates(simulation, { usesSeats = false, ownsState = () => true } = {}) {
  const states = (simulation?.states ?? []).filter((state) => !state.isUnEntity);
  return usesSeats ? states.filter((state) => ownsState(state.id)) : states;
}

function sumOf(states, key) {
  return states.reduce((sum, state) => sum + (Number(state[key]) || 0), 0);
}

function formatDelta(value, unit) {
  const rounded = Math.round(value);
  const text = `${rounded > 0 ? '+' : ''}${rounded.toLocaleString('sr-RS')}`;
  return unit ? `${text} ${unit}` : text;
}

// Promjene izmedju dva snimka simulacije; nula se ne prikazuje, a nestale drzave se navode po imenu.
function buildTurnChanges(previous, next, scope) {
  const before = countedStates(previous, scope);
  const after = countedStates(next, scope);
  const changes = METRICS.map((metric) => ({ metric, delta: sumOf(after, metric.key) - sumOf(before, metric.key) }))
    .filter(({ delta }) => Math.round(delta) !== 0)
    .map(({ metric, delta }) => ({ label: metric.label, value: formatDelta(delta, metric.unit), tone: delta > 0 ? 'green' : 'red' }));
  const remaining = new Set(after.map((state) => Number(state.id)));
  before.filter((state) => !remaining.has(Number(state.id)))
    .forEach((state) => changes.push({ label: 'Država nestala', value: state.name, tone: 'red' }));
  return changes.slice(0, MAX_CHANGES);
}

function buildTurnTransition(previous, next, scope = {}) {
  const summary = summarizeHud(next, scope);
  if (!summary) return null;
  const changes = previous ? buildTurnChanges(previous, next, scope) : [];
  return {
    turnNumber: summary.turnNumber,
    title: `POTEZ ${summary.turnNumber}`,
    subtitle: summary.dateLabel,
    changes: changes.length ? changes : [{ label: 'Stanje', value: 'bez većih promjena', tone: 'neutral' }]
  };
}

function isTransitionSkipKey(key) {
  return SKIP_KEYS.has(key);
}

// Taster na prelaznom ekranu (REQ-SW-1190): 'dismiss' nastavlja, 'ignore' je zadrzan taster, 'hold' (Tab) i 'scroll'
// zadrzavaju sazetak. Precice pregledaca (F5, Ctrl+R) vracaju null i rade kao inace.
function resolveTransitionKey({ key, repeat = false, ctrlKey = false, metaKey = false }) {
  if (SKIP_KEYS.has(key)) return repeat ? 'ignore' : 'dismiss';
  if (key === 'Tab') return 'hold';
  if (ctrlKey || metaKey || /^F\d+$/.test(key)) return null;
  return 'scroll';
}

export {
  MAX_CHANGES,
  CHRONICLE_OPENED_EVENT,
  CHRONICLE_SELECTOR,
  TURN_TRANSITION_MS,
  announceChronicleOpened,
  buildTurnChanges,
  buildTurnTransition,
  isTransitionSkipKey,
  resolveTransitionKey
};
