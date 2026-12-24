import { run } from '../config/database.js';
import {
  distributeWeaponStackAcrossUnits,
  findRequiredUnitTargetsForHolding,
  resolveDistributionPlan
} from './simulationArmyStructureDistributionRepository.js';
import { ensureArmyGroupInSimulation } from './simulationArmyStructureShared.js';
import { buildReserveTransitSource, ensureStackNotInTransit } from './simulationArmyReserveRepository.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';
import { sendExcessAfterRiflesLeft } from './simulationArmyExcessRepository.js';

async function resolveWeaponRelocationTarget(simulationId, targetArmyId, targetGroupId, holdingDistribution) {
  const targetGroupRow = await ensureArmyGroupInSimulation(simulationId, targetArmyId, targetGroupId);

  if (targetGroupRow.group_type !== 'holding' && Array.isArray(holdingDistribution)) {
    throw new Error('Ručna raspodjela je dozvoljena samo kada je cilj holding grupa.');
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

function createHoldingDistributionAllocator(distributionPlan) {
  if (!Array.isArray(distributionPlan)) {
    return () => null;
  }

  const remainingDistribution = distributionPlan.map((item) => ({
    groupId: Number(item.groupId),
    quantity: Number(item.quantity)
  }));

  return (requiredQuantity) => {
    const chunkDistribution = [];
    let remainingQuantity = Number(requiredQuantity);

    for (const item of remainingDistribution) {
      const takeQuantity = Math.min(item.quantity, remainingQuantity);

      if (takeQuantity > 0) {
        chunkDistribution.push({ groupId: item.groupId, quantity: takeQuantity });
        item.quantity -= takeQuantity;
        remainingQuantity -= takeQuantity;
      }

      if (remainingQuantity === 0) {
        break;
      }
    }

    if (remainingQuantity > 0) {
      throw new Error('Raspodjela ne pokriva cijelu količinu batch transfera.');
    }

    return chunkDistribution;
  };
}

function resolveBatchHoldingDistribution(target, totalQuantity, requestedDistribution) {
  if (target.groupRow.group_type !== 'holding') {
    return null;
  }

  return resolveDistributionPlan(totalQuantity, target.holdingUnitTargets, requestedDistribution);
}

async function relocateWeaponStackQuantityInTransaction(
  simulationId,
  sourceStack,
  target,
  quantity,
  holdingDistribution = null
) {
  ensureStackNotInTransit(sourceStack);
  const stackSignature = {
    ...resolveStackMergeSignature(sourceStack),
    transitSource: await buildReserveTransitSource(simulationId, sourceStack)
  };

  await reduceSourceWeaponStack(sourceStack, quantity);
  await sendExcessAfterRiflesLeft(simulationId, sourceStack);

  if (target.groupRow.group_type === 'holding') {
    await distributeWeaponStackAcrossUnits(
      simulationId,
      target.armyId,
      target.holdingUnitTargets,
      stackSignature,
      quantity,
      holdingDistribution
    );
    return;
  }

  await upsertWeaponStackInGroup(simulationId, target.armyId, Number(target.groupRow.id), stackSignature, quantity);
}

async function relocateWeaponStackQuantity(simulationId, sourceStack, target, quantity, holdingDistribution = null) {
  await run('BEGIN TRANSACTION;');

  try {
    await relocateWeaponStackQuantityInTransaction(
      simulationId,
      sourceStack,
      target,
      quantity,
      holdingDistribution
    );

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

export {
  createHoldingDistributionAllocator,
  reduceSourceWeaponStack,
  relocateWeaponStackQuantity,
  relocateWeaponStackQuantityInTransaction,
  resolveBatchHoldingDistribution,
  resolveWeaponRelocationTarget
};
