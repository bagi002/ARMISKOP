import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import { ensureArmyInSimulation, ensureSimulationExists } from './simulationArmyStructureShared.js';
import { findTransferableWeaponStack } from './simulationArmyStructureWeaponMovementRepository.js';
import { ensureTargetArmyForTransfer } from './simulationArmyCrossTransferShared.js';
import { relocateWeaponStackQuantity, resolveWeaponRelocationTarget } from './simulationArmyWeaponRelocation.js';

async function transferSimulationArmyWeaponStackToArmy(simulationId, armyId, stackId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);

  const sourceStack = await findTransferableWeaponStack(simulationId, armyId, stackId, payload.quantity, 'prebacivanje');

  await ensureTargetArmyForTransfer(simulationId, armyId, payload.targetArmyId);

  const target = await resolveWeaponRelocationTarget(
    simulationId,
    payload.targetArmyId,
    payload.targetGroupId,
    payload.holdingDistribution
  );

  await relocateWeaponStackQuantity(simulationId, sourceStack, target, payload.quantity, payload.holdingDistribution);

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { transferSimulationArmyWeaponStackToArmy };
