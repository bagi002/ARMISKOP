import { all, run } from '../config/database.js';
import { ensureTransferAllowedByConfederation } from './confederation/memberWeaponLimitRepository.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  listArmyGroupRows
} from './simulationArmyStructureShared.js';
import { resolveDescendantGroupIds } from './simulationArmyStructureGroupTree.js';
import { ensureTargetArmyForTransfer, ensureTargetHoldingGroupForTransfer } from './simulationArmyCrossTransferShared.js';
import { applyGroupReserveTransition, ensureZoneNotChanging, findGroupZone } from './simulationArmyReserveRepository.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { applyArmyGroupNaming, ensureArmyDepthAllowed } from './simulationArmyGroupNamingRepository.js';

function resolveMovedGroupIds(groupRows, groupId) {
  return [Number(groupId), ...resolveDescendantGroupIds(groupRows, groupId)];
}

function findMovedDefaultGroup(groupRows, movedGroupIds) {
  const movedGroupIdSet = new Set(movedGroupIds.map(Number));

  return groupRows.find(
    (row) => movedGroupIdSet.has(Number(row.id)) && Boolean(Number(row.is_default ?? 0))
  ) ?? null;
}

async function ensureGroupCanLeaveArmy(simulationId, armyId, groupId, groupRows, movedGroupIds) {
  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);
  const movedDefaultGroup = findMovedDefaultGroup(groupRows, movedGroupIds);

  if (movedDefaultGroup) {
    throw new Error('Podstablo koje sadrži default grupu "Rezerva" ne može biti prebačeno u drugu vojsku.');
  }

  return groupRow;
}

// Premjesta podstablo sa naoruzanjem u drugu vojsku; poziva se u transakciji pozivaoca.
async function relocateGroupSubtree(simulationId, sourceArmyId, movedGroupIds, targetArmyId, movedRootGroupId, targetParentGroupId) {
  const idPlaceholders = movedGroupIds.map(() => '?').join(', ');
  await run(
    `UPDATE simulation_army_weapon_stacks SET army_id = ? WHERE simulation_id = ? AND group_id IN (${idPlaceholders});`,
    [targetArmyId, simulationId, ...movedGroupIds]
  );
  await run(
    `UPDATE simulation_army_groups SET army_id = ?, is_default = 0 WHERE simulation_id = ? AND id IN (${idPlaceholders});`,
    [targetArmyId, simulationId, ...movedGroupIds]
  );
  await run(
    'UPDATE simulation_army_groups SET parent_group_id = ? WHERE simulation_id = ? AND id = ?;',
    [targetParentGroupId, simulationId, movedRootGroupId]
  );
  await applyArmyGroupNaming(simulationId, sourceArmyId);
  await applyArmyGroupNaming(simulationId, targetArmyId);
}

async function moveGroupSubtreeToArmy(...args) {
  await run('BEGIN TRANSACTION;');

  try {
    await relocateGroupSubtree(...args);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function transferSimulationArmyGroupToArmy(simulationId, armyId, groupId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const movedGroupIds = resolveMovedGroupIds(groupRows, groupId);
  await ensureGroupCanLeaveArmy(simulationId, armyId, groupId, groupRows, movedGroupIds);
  await ensureTargetArmyForTransfer(simulationId, armyId, payload.targetArmyId);
  await ensureTargetHoldingGroupForTransfer(simulationId, payload.targetArmyId, payload.targetParentGroupId);
  const movedStacks = await all(
    `SELECT category, quantity FROM simulation_army_weapon_stacks WHERE simulation_id = ? AND group_id IN (${movedGroupIds.map(() => '?').join(', ')});`,
    [simulationId, ...movedGroupIds]
  );
  await ensureTransferAllowedByConfederation(simulationId, armyId, payload.targetArmyId, movedStacks);
  const wasZone = resolveGroupZone(resolveGroupZones(groupRows), groupId);
  ensureZoneNotChanging(wasZone);
  if (payload.targetParentGroupId !== null && payload.targetParentGroupId !== undefined) {
    const targetZone = await findGroupZone(simulationId, payload.targetArmyId, payload.targetParentGroupId);
    ensureZoneNotChanging(targetZone);
    // Ljudi prelaze sa grupom i u drugu drzavu (REQ-SW-317), ali zona Rezerve nema ljude.
    const movedPersonnel = groupRows.filter((row) => movedGroupIds.includes(Number(row.id))).reduce((sum, row) => sum + Number(row.personnel ?? 0), 0);
    if (targetZone.zone === ARMY_ZONE.RESERVE && movedPersonnel > 0) {
      throw new Error('Grupa sa ljudima ne može u zonu Rezerve; prvo postavite 0 ljudi.');
    }
  }

  const targetRows = await listArmyGroupRows(simulationId, payload.targetArmyId);
  const movedRows = groupRows
    .filter((row) => movedGroupIds.includes(Number(row.id)))
    .map((row) => (Number(row.id) === Number(groupId) ? { ...row, parent_group_id: payload.targetParentGroupId ?? null } : row));
  ensureArmyDepthAllowed(targetRows, [...targetRows, ...movedRows]);

  await moveGroupSubtreeToArmy(
    simulationId,
    armyId,
    movedGroupIds,
    payload.targetArmyId,
    Number(groupId),
    payload.targetParentGroupId
  );
  const isZone = await findGroupZone(simulationId, payload.targetArmyId, Number(groupId));
  await applyGroupReserveTransition(simulationId, movedGroupIds, wasZone, isZone);

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { findMovedDefaultGroup, relocateGroupSubtree, resolveMovedGroupIds, transferSimulationArmyGroupToArmy };
