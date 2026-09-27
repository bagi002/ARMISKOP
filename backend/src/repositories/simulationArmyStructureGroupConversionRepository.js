import { run } from '../config/database.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  listArmyGroupRows,
  listArmyWeaponStackRows
} from './simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';
import { resolveDescendantGroupIds } from './simulationArmyStructureGroupTree.js';
import { transferEngagementToHoldingUnits } from './simulationBattleEngagementConversionRepository.js';

async function createChildUnitGroup(simulationId, armyId, parentGroupId, name) {
  const insertResult = await run(
    `
      INSERT INTO simulation_army_groups (
        simulation_id,
        army_id,
        parent_group_id,
        group_type,
        name,
        is_default
      )
      VALUES (?, ?, ?, 'unit', ?, 0);
    `,
    [simulationId, armyId, parentGroupId, name]
  );

  return Number(insertResult.lastID);
}

function ensureFullStackDistribution(groupStackRows, units) {
  const stackRowsById = new Map(groupStackRows.map((stackRow) => [Number(stackRow.id), stackRow]));
  const assignedByStackId = new Map();

  units.forEach((unit, unitIndex) => {
    for (const allocation of unit.stacks) {
      const stackRow = stackRowsById.get(allocation.stackId);

      if (!stackRow) {
        throw new Error(`Raspodela jedinice #${unitIndex + 1} sadrzi naoruzanje koje ne pripada ovoj jedinici.`);
      }

      assignedByStackId.set(allocation.stackId, (assignedByStackId.get(allocation.stackId) ?? 0) + allocation.quantity);
    }
  });

  for (const stackRow of groupStackRows) {
    const assignedQuantity = assignedByStackId.get(Number(stackRow.id)) ?? 0;

    if (assignedQuantity !== Number(stackRow.quantity)) {
      throw new Error(
        `Naoruzanje "${stackRow.name}" mora biti u celosti rasporedjeno u nove jedinice (rasporedjeno ${assignedQuantity} od ${stackRow.quantity}).`
      );
    }
  }

  return stackRowsById;
}

async function convertUnitToHoldingGroup(simulationId, armyId, groupRow, payload) {
  const stackRows = await listArmyWeaponStackRows(simulationId, armyId);
  const groupStackRows = stackRows.filter((stackRow) => Number(stackRow.group_id) === Number(groupRow.id));

  if (groupStackRows.length > 0 && payload.units.length === 0) {
    throw new Error('Jedinica sa naoruzanjem se moze pretvoriti u holding grupu samo uz bar jednu novu jedinicu za raspodelu.');
  }

  const stackRowsById = ensureFullStackDistribution(groupStackRows, payload.units);

  await run('BEGIN TRANSACTION;');

  try {
    const createdUnits = [];
    for (const unit of payload.units) {
      const unitGroupId = await createChildUnitGroup(simulationId, armyId, Number(groupRow.id), unit.name);
      createdUnits.push({ id: unitGroupId, name: unit.name });

      for (const allocation of unit.stacks) {
        const stackSignature = resolveStackMergeSignature(stackRowsById.get(allocation.stackId));
        await upsertWeaponStackInGroup(simulationId, armyId, unitGroupId, stackSignature, allocation.quantity);
      }
    }

    await run(
      `
        DELETE FROM simulation_army_weapon_stacks
        WHERE simulation_id = ? AND army_id = ? AND group_id = ?;
      `,
      [simulationId, armyId, groupRow.id]
    );

    await run(
      `
        UPDATE simulation_army_groups
        SET group_type = 'holding'
        WHERE simulation_id = ? AND army_id = ? AND id = ?;
      `,
      [simulationId, armyId, groupRow.id]
    );
    await transferEngagementToHoldingUnits(Number(groupRow.id), createdUnits);

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationArmyStructureById(simulationId, armyId);
}

async function convertHoldingToUnitGroup(simulationId, armyId, groupRow) {
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const descendantGroupIds = resolveDescendantGroupIds(groupRows, Number(groupRow.id));
  const stackRows = await listArmyWeaponStackRows(simulationId, armyId);
  const absorbedStackRows = stackRows.filter((stackRow) => descendantGroupIds.has(Number(stackRow.group_id)));

  await run('BEGIN TRANSACTION;');

  try {
    for (const stackRow of absorbedStackRows) {
      const stackSignature = resolveStackMergeSignature(stackRow);
      await upsertWeaponStackInGroup(simulationId, armyId, Number(groupRow.id), stackSignature, Number(stackRow.quantity));
    }

    for (const descendantGroupId of descendantGroupIds) {
      await run(
        `
          DELETE FROM simulation_army_weapon_stacks
          WHERE simulation_id = ? AND army_id = ? AND group_id = ?;
        `,
        [simulationId, armyId, descendantGroupId]
      );
    }

    for (const descendantGroupId of descendantGroupIds) {
      await run(
        `
          DELETE FROM simulation_army_groups
          WHERE simulation_id = ? AND army_id = ? AND id = ?;
        `,
        [simulationId, armyId, descendantGroupId]
      );
    }

    await run(
      `
        UPDATE simulation_army_groups
        SET group_type = 'unit'
        WHERE simulation_id = ? AND army_id = ? AND id = ?;
      `,
      [simulationId, armyId, groupRow.id]
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationArmyStructureById(simulationId, armyId);
}

async function convertSimulationArmyGroupType(simulationId, armyId, groupId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  const groupRow = await ensureArmyGroupInSimulation(simulationId, armyId, groupId);

  if (groupRow.group_type === payload.targetType) {
    throw new Error('Izabrani cvor je vec trazenog tipa.');
  }

  if (payload.targetType === 'holding') {
    return convertUnitToHoldingGroup(simulationId, armyId, groupRow, payload);
  }

  return convertHoldingToUnitGroup(simulationId, armyId, groupRow);
}

export { convertSimulationArmyGroupType };
