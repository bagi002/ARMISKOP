import { chronicleLinkTarget } from '../chronicleUi.js';

// Tekst i tastatura ekrana velikog trenutka (REQ-SW-1439).
const MARKER_NAME = 'big-moment.seen';
// Hronika najduže toliko čeka podatak da li potez ima veliki trenutak.
const MOMENT_DEADLINE_MS = 4000;
const LABELS = { war: 'Objava rata', capital: 'Pad glavnog grada', independence: 'Nezavisnost', peace: 'Mir', alliance: 'Savez' };
const ACTIONS = { war: 'Otvori ratnu sobu', city: 'Otvori grad', state: 'Otvori državu' };
const STATE_LIMIT = 6;

const momentLabel = (moment) => LABELS[moment.kind];

function momentAction(simulationId, moment) {
  return moment.link?.id ? { label: ACTIONS[moment.link.kind], to: chronicleLinkTarget(simulationId, moment.link) } : null;
}

function momentStates({ states }) {
  const rest = states.length - STATE_LIMIT;
  // „i još 1“ zauzima isti red kao i samo ime.
  return rest > 1 ? [...states.slice(0, STATE_LIMIT), `i još ${rest}`] : states;
}

// Enter i razmak na radnji otvaraju radnju, a svuda drugdje zatvaraju; prečice pregledača (null) rade kao inače.
function resolveMomentKey({ key, repeat = false, ctrlKey = false, metaKey = false }, isOnAction) {
  if (key === 'Escape') return repeat ? 'ignore' : 'close';
  if (key === 'Enter' || key === ' ') {
    if (repeat) return 'ignore';
    return isOnAction ? 'keep' : 'close';
  }
  return ctrlKey || metaKey || /^F\d+$/.test(key) ? null : 'keep';
}

export { MARKER_NAME, MOMENT_DEADLINE_MS, momentAction, momentLabel, momentStates, resolveMomentKey };
