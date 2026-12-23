import { buildHeadquartersDecisions } from './headquartersDecisionUi.js';
import { buildTaskGroups } from './headquartersTasksUi.js';

// Provjera prije „Završi potez“ / „Spreman za potez“ (REQ-SW-1394, #901):
// prikazuje najviše 5 stavki koje stvarno ističu u tekućem potezu, bez savjeta i informacija.
const MAX_EXPIRING_ITEMS = 5;

function isExpiringInTurn(row, turnNumber) {
  if (!row || row.info || row.readOnly) return false;
  if (row.deadline === null || row.deadline === undefined) return false;
  const deadline = Number(row.deadline);
  return Number.isFinite(deadline) && deadline <= turnNumber;
}

function resolveExpiringTurnItems({ summary, proposals = null, players = [], ownedIds = [], playerId = null, simulationId, turnNumber, search = '' }) {
  const currentTurn = Number(turnNumber);
  if (!summary || !Number.isFinite(currentTurn)) {
    return { items: [], total: 0, extraCount: 0 };
  }
  const groups = buildTaskGroups({ summary, proposals, players, ownedIds, playerId, simulationId });
  const rows = buildHeadquartersDecisions(groups, currentTurn, { simulationId, search });
  const expiring = rows
    .filter((row) => isExpiringInTurn(row, currentTurn))
    .sort((left, right) => Number(left.deadline) - Number(right.deadline));
  return {
    items: expiring.slice(0, MAX_EXPIRING_ITEMS),
    total: expiring.length,
    extraCount: Math.max(0, expiring.length - MAX_EXPIRING_ITEMS)
  };
}

export { MAX_EXPIRING_ITEMS, isExpiringInTurn, resolveExpiringTurnItems };
