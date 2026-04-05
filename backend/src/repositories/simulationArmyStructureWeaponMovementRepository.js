import { run } from '../config/database.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  distributeWeaponStackAcrossUnits,
  findRequiredUnitTargetsForHolding
} from './simulationArmyStructureDistributionRepository.js';
import {
  ensureArmyGroupInSimulation,
  ensureArmyInSimulation,
  ensureSimulationExists,
  findArmyWeaponStackRow
} from './simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';

async function transferSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);

  const sourceStack = await findArmyWeaponStackRow(simulationId, armyId, stackId);

  if (!sourceStack) {
    throw new Error('Stack naoruzanja nije pronadjen u izabranoj vojsci.');
  }

  const sourceQuantity = Number(sourceStack.quantity);

  if (payload.quantity > sourceQuantity) {
    throw new Error('Kolicina za prebacivanje je veca od dostupne kolicine u stack-u.');
  }

  if (Number(sourceStack.group_id) === payload.targetGroupId) {
    throw new Error('Izaberite drugu ciljnu grupu za prebacivanje.');
  }

  const targetGroupRow = await ensureArmyGroupInSimulation(simulationId, armyId, payload.targetGroupId);

  if (targetGroupRow.group_type !== 'holding' && Array.isArray(payload.holdingDistribution)) {
    throw new Error('Rucna raspodela je dozvoljena samo kada je cilj holding grupa.');
  }

  const holdingUnitTargets =
    targetGroupRow.group_type === 'holding'
      ? await findRequiredUnitTargetsForHolding(simulationId, armyId, Number(targetGroupRow.id))
      : null;
  const sourceSignature = resolveStackMergeSignature(sourceStack);

  await run('BEGIN TRANSACTION;');

  try {
    if (payload.quantity >= sourceQuantity) {
      await run(
        `
          DELETE FROM simulation_army_weapon_stacks
          WHERE id = ?;
        `,
        [stackId]
      );
    } else {
      await run(
        `
          UPDATE simulation_army_weapon_stacks
          SET quantity = quantity - ?
          WHERE id = ?;
        `,
        [payload.quantity, stackId]
      );
    }

    if (targetGroupRow.group_type === 'holding') {
      await distributeWeaponStackAcrossUnits(
        simulationId,
        armyId,
        holdingUnitTargets,
        sourceSignature,
        payload.quantity,
        payload.holdingDistribution
      );
    } else {
      await upsertWeaponStackInGroup(simulationId, armyId, payload.targetGroupId, sourceSignature, payload.quantity);
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationArmyStructureById(simulationId, armyId);
}

async function retireSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);

  const sourceStack = await findArmyWeaponStackRow(simulationId, armyId, stackId);

  if (!sourceStack) {
    throw new Error('Stack naoruzanja nije pronadjen u izabranoj vojsci.');
  }

  const sourceQuantity = Number(sourceStack.quantity);

  if (payload.quantity > sourceQuantity) {
    throw new Error('Kolicina za povlacenje je veca od dostupne kolicine u stack-u.');
  }

  if (payload.quantity >= sourceQuantity) {
    await run(
      `
        DELETE FROM simulation_army_weapon_stacks
        WHERE id = ?;
      `,
      [stackId]
    );
  } else {
    await run(
      `
        UPDATE simulation_army_weapon_stacks
        SET quantity = quantity - ?
        WHERE id = ?;
      `,
      [payload.quantity, stackId]
    );
  }

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { retireSimulationArmyWeaponStack, transferSimulationArmyWeaponStack };
