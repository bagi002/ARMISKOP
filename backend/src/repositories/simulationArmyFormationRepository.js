import { run } from '../config/database.js';
import { clearUnitOrders, sendSubtreeToCities } from './simulationArmyFormationMarchRepository.js';
import { FORMATION_TRANSITION_TURNS } from '../../../shared/weapons/armyReadinessPolicy.js';
import { ARMY_ZONE, FORMATION_STATUS, resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { listLockedGroupIds } from './simulationBattleEngagementQueries.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { resolveDescendantGroupIds } from './simulationArmyStructureGroupTree.js';
import { findSimulationTurnNumber } from './simulationArmyReserveRepository.js';
import { resolveTransitTurns } from '../../../shared/government/index.js';
import { loadArmyGovernmentBonuses } from './simulationGovernmentBonusRepository.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  listArmyGroupRows
} from './simulationArmyStructureShared.js';

async function ensureSubtreeReadyForFormation(groupRows, groupId) {
  const descendantIds = [...resolveDescendantGroupIds(groupRows, groupId)];
  const subtreeIds = [Number(groupId), ...descendantIds];
  const descendants = groupRows.filter((row) => descendantIds.includes(Number(row.id)));
  if (descendants.some((row) => Number(row.is_default ?? 0))) {
    throw new Error('Grupa koja sadrzi "Rezervu" ne moze biti rezervni sastav.');
  }
  if (descendants.some((row) => row.formation_status)) {
    throw new Error('U podstablu vec postoji rezervni sastav; prvo ga aktiviraj.');
  }
  // Naoruzanje u prebacivanju ne smeta (REQ-SW-488): po dolasku je u zoni grupe, dakle u rezervnom sastavu.
  if ((await listLockedGroupIds(subtreeIds)).size > 0) {
    throw new Error('Jedinica angazovana u aktivnoj bici ne moze u rezervni sastav.');
  }
}

async function writeFormationStatus(groupId, status, readyTurn) {
  await run('UPDATE simulation_army_groups SET formation_status = ?, formation_ready_turn = ? WHERE id = ?;', [status, readyTurn, groupId]);
}

// Jedinica ili holding ulazi u rezervni sastav ili se aktivira; oba prelaza traju 2 poteza (REQ-SW-268).
// Jedinica van grada krece ka najblizem svom gradu i tamo stoji (REQ-SW-494).
async function setSimulationArmyGroupFormation(simulationId, armyId, groupId, { action }) {
  await ensureSimulationExists(simulationId);
  const armyRow = await ensureArmyInSimulation(simulationId, armyId);
  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const zone = resolveGroupZone(resolveGroupZones(groupRows), groupId);
  const readyTurn = (await findSimulationTurnNumber(simulationId)) + FORMATION_TRANSITION_TURNS;

  if (action === 'reserve') {
    if (zone.zone === ARMY_ZONE.RESERVE) throw new Error('Grupa u "Rezervi" ne moze biti rezervni sastav.');
    if (zone.zone === ARMY_ZONE.FORMATION) throw new Error('Grupa je vec rezervni sastav ili je deo rezervnog sastava.');
    await ensureSubtreeReadyForFormation(groupRows, Number(groupId));
    const stoppedIds = await sendSubtreeToCities(simulationId, Number(armyId), Number(armyRow.state_id), groupRows, Number(groupId));
    await writeFormationStatus(Number(groupId), FORMATION_STATUS.ENTERING, readyTurn);
    await clearUnitOrders(stoppedIds);
  } else if (action === 'activate') {
    if (groupRow.formation_status !== FORMATION_STATUS.RESERVE) {
      throw new Error('Aktivirati se moze samo grupa koja je rezervni sastav (bez prelaza u toku).');
    }
    const activationTurns = resolveTransitTurns(FORMATION_TRANSITION_TURNS, await loadArmyGovernmentBonuses(armyId));
    await writeFormationStatus(Number(groupId), FORMATION_STATUS.LEAVING, readyTurn - FORMATION_TRANSITION_TURNS + activationTurns);
  } else {
    throw new Error('Akcija mora biti "reserve" ili "activate".');
  }

  return findSimulationArmyStructureById(simulationId, armyId);
}

async function completeFormationTransitions(simulationId, nextTurnNumber) {
  const entered = await run(
    `UPDATE simulation_army_groups SET formation_status = 'reserve', formation_ready_turn = NULL
     WHERE simulation_id = ? AND formation_status = 'entering' AND formation_ready_turn <= ?;`,
    [simulationId, nextTurnNumber]
  );
  const left = await run(
    `UPDATE simulation_army_groups SET formation_status = NULL, formation_ready_turn = NULL
     WHERE simulation_id = ? AND formation_status = 'leaving' AND formation_ready_turn <= ?;`,
    [simulationId, nextTurnNumber]
  );
  return Number(entered.changes ?? 0) + Number(left.changes ?? 0);
}

// Jedinica angazovana u bitci ne sme se premestiti pod "Rezervu" ili u rezervni sastav (REQ-SW-299).
async function ensureEngagedGroupStaysActive(simulationId, armyId, groupId, parentGroupId) {
  if (!parentGroupId) return;
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  if (resolveGroupZone(resolveGroupZones(groupRows), parentGroupId).zone === ARMY_ZONE.ACTIVE) return;
  const subtreeIds = [Number(groupId), ...resolveDescendantGroupIds(groupRows, Number(groupId))];
  if ((await listLockedGroupIds(subtreeIds)).size > 0) {
    throw new Error('Jedinica angazovana u aktivnoj bici ne moze se premestiti u Rezervu ni u rezervni sastav.');
  }
}

export { completeFormationTransitions, ensureEngagedGroupStaysActive, setSimulationArmyGroupFormation };
