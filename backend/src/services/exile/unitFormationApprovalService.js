import { all } from '../../config/database.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { refillGroupFromReserve } from '../../repositories/simulationArmyRefillRepository.js';
import { createSimulationArmyGroup } from '../../repositories/simulationArmyStructureGroupRepository.js';
import { findSimulationTimeline } from '../../repositories/simulationWarSharedRepository.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';
import { listDecisionsByKindSince } from '../../repositories/government/pendingDecisionRepository.js';
import { createPendingDecision } from '../government/pendingDecisionService.js';
import { conflictError } from '../warErrors.js';
import { findUprisingPatron, isSponsoredExile } from './uprisingApprovalService.js';

// Vlada u egzilu sama kupuje naoruzanje (REQ-SW-764); nove jedinice formira uz odobrenje
// maticne drzave samo ako ju je osnovala druga drzava (REQ-SW-831).
const UNIT_FORMATION_KIND = 'exile_unit_formation';
// Poslije odbijanja vlada u egzilu ne trazi ponovo jos ovoliko poteza (REQ-SW-832).
const REJECTION_PAUSE_TURNS = 2;

async function findRecentRejection(simulationId, movementStateId, patronStateId, turnNumber) {
  const recent = await listDecisionsByKindSince(simulationId, UNIT_FORMATION_KIND, turnNumber - 50);
  return recent.filter((decision) => decision.status === 'rejected' && decision.stateId === patronStateId
    && Number(decision.payload.movementStateId) === movementStateId
    && decision.resolvedTurn !== null && turnNumber <= decision.resolvedTurn + REJECTION_PAUSE_TURNS).pop() ?? null;
}

async function loadArmyState(simulationId, armyId) {
  const [row] = await all(
    `SELECT a.state_id, s.name FROM simulation_armies a INNER JOIN simulation_states s ON s.id = a.state_id
     WHERE a.simulation_id = ? AND a.id = ?;`,
    [simulationId, armyId]
  );
  return row ? { id: Number(row.state_id), name: row.name } : null;
}

async function resolveExileFormation(simulationId, armyId) {
  const state = await loadArmyState(simulationId, armyId);
  if (!state) return null;
  const map = await findSimulationMap(simulationId);
  if (!map || map.holders.map(Number).includes(state.id)) return null;
  const { exileStateIds } = await loadExileJurisdictions(simulationId, map);
  if (!exileStateIds.has(state.id)) return null;
  if (!(await isSponsoredExile(simulationId, state.id))) return null;
  return { state, patron: await findUprisingPatron(simulationId, state.id, map, null) };
}

async function requestUnitFormation(simulationId, armyId, exile, payload) {
  if (!exile.patron) throw conflictError('Vlada u egzilu nema maticnu drzavu koja moze odobriti formiranje jedinice.', 'formation_patron_missing');
  const { turnNumber } = await findSimulationTimeline(simulationId);
  const rejection = await findRecentRejection(simulationId, exile.state.id, exile.patron.stateId, turnNumber);
  if (rejection) {
    throw conflictError(
      `${exile.patron.name} je odbila formiranje jedinice u potezu ${rejection.resolvedTurn}; novi zahtjev je moguc od poteza ${rejection.resolvedTurn + REJECTION_PAUSE_TURNS + 1}.`,
      'formation_recently_rejected'
    );
  }
  const decisionId = await createPendingDecision({
    simulationId,
    stateId: exile.patron.stateId,
    post: 'foreign',
    optionKey: 'foreign.consent',
    kind: UNIT_FORMATION_KIND,
    payload: { movementStateId: exile.state.id, movementName: exile.state.name, armyId, group: payload },
    summary: `${exile.state.name} trazi odobrenje za formiranje jedinice (${payload.personnel ?? 0} vojnika).`,
    visibleTurn: turnNumber
  });
  return { pending: true, decisionId, patron: exile.patron };
}

// Izvrsenje odobrenja: jedinica se formira u vojsci vlade u egzilu i puni iz Rezerve.
async function executeUnitFormationApproval(simulationId, decision) {
  const { armyId, group, movementName } = decision.payload;
  const exile = await resolveExileFormation(simulationId, Number(armyId));
  if (exile && exile.patron?.stateId !== decision.stateId) {
    throw conflictError('Odobrenje daje samo trenutna maticna drzava.', 'formation_patron_changed');
  }
  await createSimulationArmyGroup(simulationId, Number(armyId), { ...group, type: 'unit' }, { transactional: false });
  const [row] = await all(
    "SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ? AND group_type = 'unit';",
    [Number(armyId)]
  );
  if (row?.id) await refillGroupFromReserve(simulationId, Number(armyId), Number(row.id));
  return `Odobreno formiranje jedinice vlade u egzilu ${movementName}.`;
}

export { UNIT_FORMATION_KIND, executeUnitFormationApproval, requestUnitFormation, resolveExileFormation };
