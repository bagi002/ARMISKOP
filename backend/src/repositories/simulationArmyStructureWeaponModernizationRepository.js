import { run } from '../config/database.js';
import { findSimulationArmyStructureById } from './simulationArmyStructureReadRepository.js';
import {
  ensureArmyInSimulation,
  ensureSimulationExists,
  findArmyWeaponStackRow,
  findStateBudgetInSimulation
} from './simulationArmyStructureShared.js';
import { resolveStackMergeSignature, upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';
import { rememberWeaponModernizationPreset } from './simulationWeaponModernizationPresetRepository.js';

const MAX_MODERNIZATION_LEVEL = 3;
const MODERNIZATION_PERFORMANCE_FACTOR = 1.2;
const MODERNIZATION_COST_FACTOR = 0.3;

function resolveModernizedStackSignature(sourceStack, modernizedName) {
  const sourceSignature = resolveStackMergeSignature(sourceStack);

  return {
    ...sourceSignature,
    name: modernizedName,
    attack: sourceSignature.attack * MODERNIZATION_PERFORMANCE_FACTOR,
    defense: sourceSignature.defense * MODERNIZATION_PERFORMANCE_FACTOR,
    health: sourceSignature.health * MODERNIZATION_PERFORMANCE_FACTOR,
    modernizationLevel: sourceSignature.modernizationLevel + 1
  };
}

async function modernizeSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  await ensureSimulationExists(simulationId);
  const armyRow = await ensureArmyInSimulation(simulationId, armyId);
  const sourceStack = await findArmyWeaponStackRow(simulationId, armyId, stackId);

  if (!sourceStack) {
    throw new Error('Stack naoruzanja nije pronadjen u izabranoj vojsci.');
  }

  const sourceQuantity = Number(sourceStack.quantity);

  if (payload.quantity > sourceQuantity) {
    throw new Error('Kolicina za modernizaciju je veca od dostupne kolicine u stack-u.');
  }

  const sourceModernizationLevel = Number(sourceStack.modernization_level ?? 0);

  if (sourceModernizationLevel >= MAX_MODERNIZATION_LEVEL) {
    throw new Error('Izabrani stack je vec dostigao maksimalni nivo modernizacije (3).');
  }

  const stateBudgetRow = await findStateBudgetInSimulation(simulationId, Number(armyRow.state_id));

  if (!stateBudgetRow) {
    throw new Error('Drzava ove vojske nije pronadjena u simulaciji.');
  }

  const modernizationUnitCost = Number(sourceStack.price) * MODERNIZATION_COST_FACTOR;
  const modernizationCost = modernizationUnitCost * Number(payload.quantity);
  const stateBudget = Number(stateBudgetRow.starting_budget ?? 0);

  if (modernizationCost > stateBudget) {
    throw new Error('Drzava nema dovoljno budzeta za modernizaciju ovog naoruzanja.');
  }

  const modernizedSignature = resolveModernizedStackSignature(sourceStack, payload.name);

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

    await upsertWeaponStackInGroup(
      simulationId,
      armyId,
      Number(sourceStack.group_id),
      modernizedSignature,
      payload.quantity
    );

    const budgetUpdateResult = await run(
      `
        UPDATE simulation_states
        SET starting_budget = starting_budget - ?
        WHERE simulation_id = ? AND id = ? AND starting_budget >= ?;
      `,
      [modernizationCost, simulationId, armyRow.state_id, modernizationCost]
    );

    if (Number(budgetUpdateResult.changes ?? 0) !== 1) {
      throw new Error('Drzava nema dovoljno budzeta za modernizaciju ovog naoruzanja.');
    }

    await rememberWeaponModernizationPreset(simulationId, {
      sourceName: sourceStack.name,
      sourceModernizationLevel,
      modernizedName: payload.name
    });

    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }

  return findSimulationArmyStructureById(simulationId, armyId);
}

export { modernizeSimulationArmyWeaponStack };
