import { countWaitingTasks } from '../../../shared/turnTasks/turnTaskPolicy.js';
import { buildTaskRows } from './headquartersDecisionUi.js';

// Provjera prije „Završi potez“ / „Spreman za potez“ (REQ-SW-1395, #901): najviše 5 stavki koje propadaju na kraju ovog
// poteza. To je grupa „Ističe sada“ istog spiska koji vide Središte i Depeše (REQ-SW-1401).
const MAX_EXPIRING_ITEMS = 5;
const NOTHING = Object.freeze({ items: [], total: 0, extraCount: 0 });

// listTurn je potez na koji se spisak odnosi; spisak prošlog poteza ne zadržava novi.
function resolveExpiringTurnItems({ groups, simulationId, listTurn, turnNumber, getReturn = () => null }) {
  if (listTurn == null || turnNumber == null || Number(listTurn) !== Number(turnNumber)) return NOTHING;
  const rows = buildTaskRows((groups ?? []).filter((group) => group.key === 'now'), { simulationId, turnNumber: Number(turnNumber), getReturn });
  const items = rows.slice(0, MAX_EXPIRING_ITEMS);
  const total = countWaitingTasks(rows);
  return { items, total, extraCount: total - countWaitingTasks(items) };
}

export { MAX_EXPIRING_ITEMS, resolveExpiringTurnItems };
