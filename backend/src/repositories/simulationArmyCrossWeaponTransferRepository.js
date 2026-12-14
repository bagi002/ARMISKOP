import { run } from '../config/database.js';
import { ensureTransferAllowedByConfederation } from './confederation/memberWeaponLimitRepository.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { ensureArmyInSimulation, ensureSimulationExists } from './simulationArmyStructureShared.js';
import { findTransferableWeaponStack } from './simulationArmyStructureWeaponMovementRepository.js';
import { ensureTargetArmyForTransfer } from './simulationArmyCrossTransferShared.js';
import {
  createHoldingDistributionAllocator,
  relocateWeaponStackQuantity,
  relocateWeaponStackQuantityInTransaction,
  resolveBatchHoldingDistribution,
  resolveWeaponRelocationTarget
} from './simulationArmyWeaponRelocation.js';

async function transferSimulationArmyWeaponStackToArmy(simulationId, armyId, stackId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);

  const sourceStack = await findTransferableWeaponStack(simulationId, armyId, stackId, payload.quantity, 'prebacivanje');

  await ensureTargetArmyForTransfer(simulationId, armyId, payload.targetArmyId);
  await ensureTransferAllowedByConfederation(simulationId, armyId, payload.targetArmyId, [{ category: sourceStack.category, quantity: payload.quantity }]);

  const target = await resolveWeaponRelocationTarget(
    simulationId,
    payload.targetArmyId,
    payload.targetGroupId,
    payload.holdingDistribution
  );

  await relocateWeaponStackQuantity(simulationId, sourceStack, target, payload.quantity, payload.holdingDistribution);

  return findSimulationArmyStructureById(simulationId, armyId);
}

async function transferSimulationArmyWeaponStacksToArmy(simulationId, armyId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);
  await ensureTargetArmyForTransfer(simulationId, armyId, payload.targetArmyId);

  const sourceStacks = [];

  for (const transfer of payload.transfers) {
    sourceStacks.push(
      await findTransferableWeaponStack(
        simulationId,
        armyId,
        transfer.stackId,
        transfer.quantity,
        'batch prebacivanje'
      )
    );
  }
  await ensureTransferAllowedByConfederation(simulationId, armyId, payload.targetArmyId, sourceStacks.map((stack, index) => (
    { category: stack.category, quantity: payload.transfers[index].quantity }
  )));

  const target = await resolveWeaponRelocationTarget(
    simulationId,
    payload.targetArmyId,
    payload.targetGroupId,
    payload.holdingDistribution
  );
  const totalQuantity = payload.transfers.reduce((sum, transfer) => sum + transfer.quantity, 0);
  const distributionPlan = resolveBatchHoldingDistribution(target, totalQuantity, payload.holdingDistribution);
  const allocateHoldingDistribution = createHoldingDistributionAllocator(distributionPlan);

  await run('BEGIN TRANSACTION;');

  try {
    for (let index = 0; index < payload.transfers.length; index += 1) {
      const transfer = payload.transfers[index];

      await relocateWeaponStackQuantityInTransaction(
        simulationId,
        sourceStacks[index],
        target,
        transfer.quantity,
        allocateHoldingDistribution(transfer.quantity)
      );
    }

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { transferSimulationArmyWeaponStacksToArmy, transferSimulationArmyWeaponStackToArmy };
