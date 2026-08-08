import { run } from '../config/database.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  listArmyGroupRows
} from './simulationArmyStructureShared.js';
import { resolveDescendantGroupIds } from './simulationArmyStructureGroupTree.js';
import { ensureTargetArmyForTransfer, ensureTargetHoldingGroupForTransfer } from './simulationArmyCrossTransferShared.js';

function resolveMovedGroupIds(groupRows, groupId) {
  return [Number(groupId), ...resolveDescendantGroupIds(groupRows, groupId)];
}

async function ensureGroupCanLeaveArmy(simulationId, armyId, groupId) {
  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);

  if (Boolean(Number(groupRow.is_default ?? 0))) {
    throw new Error('Default grupa "Rezerva" ne moze biti prebacena u drugu vojsku.');
  }

  return groupRow;
}

async function moveGroupSubtreeToArmy(simulationId, movedGroupIds, targetArmyId, movedRootGroupId, targetParentGroupId) {
  const idPlaceholders = movedGroupIds.map(() => '?').join(', ');

  await run('BEGIN TRANSACTION;');

  try {
    await run(
      `
        UPDATE simulation_army_weapon_stacks
        SET army_id = ?
        WHERE simulation_id = ? AND group_id IN (${idPlaceholders});
      `,
      [targetArmyId, simulationId, ...movedGroupIds]
    );

    await run(
      `
        UPDATE simulation_army_groups
        SET army_id = ?, is_default = 0
        WHERE simulation_id = ? AND id IN (${idPlaceholders});
      `,
      [targetArmyId, simulationId, ...movedGroupIds]
    );

    await run(
      `
        UPDATE simulation_army_groups
        SET parent_group_id = ?
        WHERE simulation_id = ? AND id = ?;
      `,
      [targetParentGroupId, simulationId, movedRootGroupId]
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function transferSimulationArmyGroupToArmy(simulationId, armyId, groupId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  await ensureGroupCanLeaveArmy(simulationId, armyId, groupId);
  await ensureTargetArmyForTransfer(simulationId, armyId, payload.targetArmyId);
  await ensureTargetHoldingGroupForTransfer(simulationId, payload.targetArmyId, payload.targetParentGroupId);

  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const movedGroupIds = resolveMovedGroupIds(groupRows, groupId);

  await moveGroupSubtreeToArmy(
    simulationId,
    movedGroupIds,
    payload.targetArmyId,
    Number(groupId),
    payload.targetParentGroupId
  );

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { transferSimulationArmyGroupToArmy };
