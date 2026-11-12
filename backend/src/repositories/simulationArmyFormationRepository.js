import { all, run } from '../config/database.js';
import { createHexGrid } from '../../../shared/map/index.js';
import { isWithinKm } from '../../../shared/movement/index.js';
import { loadBattleRules } from './contactBattles/battleRulesRepository.js';
import { findSimulationMap } from './simulationMapRepository.js';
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

async function ensureSubtreeReadyForFormation(simulationId, groupRows, groupId) {
  const descendantIds = [...resolveDescendantGroupIds(groupRows, groupId)];
  const subtreeIds = [Number(groupId), ...descendantIds];
  const descendants = groupRows.filter((row) => descendantIds.includes(Number(row.id)));
  if (descendants.some((row) => Number(row.is_default ?? 0))) {
    throw new Error('Grupa koja sadrzi "Rezervu" ne moze biti rezervni sastav.');
  }
  if (descendants.some((row) => row.formation_status)) {
    throw new Error('U podstablu vec postoji rezervni sastav; prvo ga aktiviraj.');
  }
  const placeholders = subtreeIds.map(() => '?').join(', ');
  const [transit] = await all(
    `SELECT COUNT(*) AS count FROM simulation_army_weapon_stacks
     WHERE simulation_id = ? AND transit_kind IS NOT NULL AND group_id IN (${placeholders});`,
    [simulationId, ...subtreeIds]
  );
  if (Number(transit?.count ?? 0) > 0) {
    throw new Error('Sacekaj da se zavrsi prebacivanje naoruzanja u ovoj grupi.');
  }
  if ((await listLockedGroupIds(subtreeIds)).size > 0) {
    throw new Error('Jedinica angazovana u aktivnoj bici ne moze u rezervni sastav.');
  }
}

async function writeFormationStatus(groupId, status, readyTurn) {
  await run('UPDATE simulation_army_groups SET formation_status = ?, formation_ready_turn = ? WHERE id = ?;', [status, readyTurn, groupId]);
}

// Jedinica ili holding ulazi u rezervni sastav ili se aktivira; oba prelaza traju 2 poteza (REQ-SW-268).
// U rezervni sastav ulazi samo jedinica u radijusu grada (REQ-SW-346, REQ-SW-355); u sastavu stoji tu.
async function ensureSubtreeInCities(simulationId, groupRows, groupId) {
  const cells = (await all('SELECT map_cell FROM simulation_cities WHERE simulation_id = ?;', [simulationId])).map((row) => Number(row.map_cell));
  const map = await findSimulationMap(simulationId);
  const grid = map ? createHexGrid(map.cols, map.rows) : null;
  const { cityRadiusKm } = await loadBattleRules(simulationId);
  const cityCells = { has: (cell) => cells.includes(cell) || (grid !== null && cells.some((city) => isWithinKm(grid, city, cell, cityRadiusKm))) };
  const childrenOf = (id) => groupRows.filter((row) => Number(row.parent_group_id) === id);
  const units = [];
  const visit = (row) => (row.group_type === 'unit' ? units.push(row) : childrenOf(Number(row.id)).forEach(visit));
  visit(groupRows.find((row) => Number(row.id) === groupId));
  const outside = units.filter((row) => row.map_cell !== null && row.map_cell !== undefined && !cityCells.has(Number(row.map_cell)));
  if (outside.length) throw new Error(`U rezervni sastav ulazi samo jedinica u radijusu grada (van grada: ${outside.map((row) => row.name).join(', ')}).`);
  return units.map((row) => Number(row.id));
}

async function setSimulationArmyGroupFormation(simulationId, armyId, groupId, { action }) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const zone = resolveGroupZone(resolveGroupZones(groupRows), groupId);
  const readyTurn = (await findSimulationTurnNumber(simulationId)) + FORMATION_TRANSITION_TURNS;

  if (action === 'reserve') {
    if (zone.zone === ARMY_ZONE.RESERVE) throw new Error('Grupa u "Rezervi" ne moze biti rezervni sastav.');
    if (zone.zone === ARMY_ZONE.FORMATION) throw new Error('Grupa je vec rezervni sastav ili je deo rezervnog sastava.');
    await ensureSubtreeReadyForFormation(simulationId, groupRows, Number(groupId));
    const unitIds = await ensureSubtreeInCities(simulationId, groupRows, Number(groupId));
    await writeFormationStatus(Number(groupId), FORMATION_STATUS.ENTERING, readyTurn);
    for (const unitId of unitIds) await run('UPDATE simulation_army_groups SET map_order = NULL, move_progress = 0 WHERE id = ?;', [unitId]);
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
