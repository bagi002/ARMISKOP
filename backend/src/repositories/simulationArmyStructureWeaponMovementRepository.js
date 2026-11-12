import { run } from '../config/database.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  ensureArmyInSimulation,
  ensureSimulationExists,
  findArmyWeaponStackRow
} from './simulationArmyStructureShared.js';
import { relocateWeaponStackQuantity, resolveWeaponRelocationTarget } from './simulationArmyWeaponRelocation.js';
import { sendExcessAfterRiflesLeft } from './simulationArmyExcessRepository.js';

async function findTransferableWeaponStack(simulationId, armyId, stackId, quantity, actionLabel) {
  const sourceStack = await findArmyWeaponStackRow(simulationId, armyId, stackId);

  if (!sourceStack) {
    throw new Error('Stack naoruzanja nije pronadjen u izabranoj vojsci.');
  }

  if (quantity > Number(sourceStack.quantity)) {
    throw new Error(`Kolicina za ${actionLabel} je veca od dostupne kolicine u stack-u.`);
  }

  return sourceStack;
}

async function transferSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);

  const sourceStack = await findTransferableWeaponStack(simulationId, armyId, stackId, payload.quantity, 'prebacivanje');

  if (Number(sourceStack.group_id) === payload.targetGroupId) {
    throw new Error('Izaberite drugu ciljnu grupu za prebacivanje.');
  }

  const target = await resolveWeaponRelocationTarget(simulationId, armyId, payload.targetGroupId, payload.holdingDistribution);

  await relocateWeaponStackQuantity(simulationId, sourceStack, target, payload.quantity, payload.holdingDistribution);

  return findSimulationArmyStructureById(simulationId, armyId);
}

async function retireSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  await ensureSimulationExists(simulationId);
  await ensureArmyInSimulation(simulationId, armyId);

  const sourceStack = await findTransferableWeaponStack(simulationId, armyId, stackId, payload.quantity, 'povlacenje');
  const sourceQuantity = Number(sourceStack.quantity);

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
  await sendExcessAfterRiflesLeft(simulationId, sourceStack);

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { findTransferableWeaponStack, retireSimulationArmyWeaponStack, transferSimulationArmyWeaponStack };
