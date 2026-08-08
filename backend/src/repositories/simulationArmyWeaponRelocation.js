import { run } from '../config/database.js';
import {
  distributeWeaponStackAcrossUnits,
  findRequiredUnitTargetsForHolding
} from './simulationArmyStructureDistributionRepository.js';
import { ensureArmyGroupInSimulation } from './simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';

async function resolveWeaponRelocationTarget(simulationId, targetArmyId, targetGroupId, holdingDistribution) {
  const targetGroupRow = await ensureArmyGroupInSimulation(simulationId, targetArmyId, targetGroupId);

  if (targetGroupRow.group_type !== 'holding' && Array.isArray(holdingDistribution)) {
    throw new Error('Rucna raspodela je dozvoljena samo kada je cilj holding grupa.');
  }

  const holdingUnitTargets =
    targetGroupRow.group_type === 'holding'
      ? await findRequiredUnitTargetsForHolding(simulationId, targetArmyId, Number(targetGroupRow.id))
      : null;

  return {
    armyId: Number(targetArmyId),
    groupRow: targetGroupRow,
    holdingUnitTargets
  };
}

async function reduceSourceWeaponStack(sourceStack, quantity) {
  if (quantity >= Number(sourceStack.quantity)) {
    await run(
      `
        DELETE FROM simulation_army_weapon_stacks
        WHERE id = ?;
      `,
      [sourceStack.id]
    );

    return;
  }

  await run(
    `
      UPDATE simulation_army_weapon_stacks
      SET quantity = quantity - ?
      WHERE id = ?;
    `,
    [quantity, sourceStack.id]
  );
}

async function relocateWeaponStackQuantity(simulationId, sourceStack, target, quantity, holdingDistribution = null) {
  const stackSignature = resolveStackMergeSignature(sourceStack);

  await run('BEGIN TRANSACTION;');

  try {
    await reduceSourceWeaponStack(sourceStack, quantity);

    if (target.groupRow.group_type === 'holding') {
      await distributeWeaponStackAcrossUnits(
        simulationId,
        target.armyId,
        target.holdingUnitTargets,
        stackSignature,
        quantity,
        holdingDistribution
      );
    } else {
      await upsertWeaponStackInGroup(simulationId, target.armyId, Number(target.groupRow.id), stackSignature, quantity);
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

export { relocateWeaponStackQuantity, resolveWeaponRelocationTarget };
