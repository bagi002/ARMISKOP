import { buildArmyGroupTree } from '../models/armyStructureModel.js';
import { createEmptyCategoryCounts } from '../models/armyWeaponStackModel.js';
import {
  ensureSimulationExists,
  findArmyRow,
  listArmyGroupRows,
  listArmyWeaponStackRows
} from './simulationArmyStructureShared.js';
import { loadUnPurchasePolicyForState } from './simulationUnPurchasePolicyRepository.js';

function resolveArmyTotalsFromStacks(stacks) {
  const totals = createEmptyCategoryCounts();
  let totalWeaponCount = 0;
  let points = 0;

  for (const stack of stacks) {
    const quantity = Number(stack.quantity ?? 0);
    const stackPoints = Number(stack.totalPoints ?? 0);
    totalWeaponCount += quantity;
    points += stackPoints;

    if (stack.category === 'armored_vehicles') {
      totals.armoredVehicleCount += quantity;
    }

    if (stack.category === 'artillery') {
      totals.artilleryCount += quantity;
    }

    if (stack.category === 'tanks') {
      totals.tankCount += quantity;
    }

    if (stack.category === 'pvo') {
      totals.pvoCount += quantity;
    }

    if (stack.category === 'helicopters') {
      totals.helicopterCount += quantity;
    }

    if (stack.category === 'aircraft') {
      totals.airplaneCount += quantity;
    }
  }

  return {
    ...totals,
    totalWeaponCount,
    points
  };
}

async function findSimulationArmyStructureById(simulationId, armyId) {
  await ensureSimulationExists(simulationId);

  const armyRow = await findArmyRow(simulationId, armyId);

  if (!armyRow) {
    return null;
  }

  const [groupRows, stackRows, unPurchasePolicy] = await Promise.all([
    listArmyGroupRows(simulationId, armyId),
    listArmyWeaponStackRows(simulationId, armyId),
    loadUnPurchasePolicyForState(simulationId, armyRow.state_id)
  ]);

  const { groups, stacks } = buildArmyGroupTree(groupRows, stackRows);
  const armyTotals = resolveArmyTotalsFromStacks(stacks);
  const defaultGroup = groups.find((group) => group.isDefault) ?? null;

  return {
    id: armyRow.id,
    simulationId: armyRow.simulation_id,
    stateId: armyRow.state_id,
    stateName: armyRow.state_name,
    name: armyRow.name,
    points: armyTotals.points,
    armoredVehicleCount: armyTotals.armoredVehicleCount,
    artilleryCount: armyTotals.artilleryCount,
    tankCount: armyTotals.tankCount,
    pvoCount: armyTotals.pvoCount,
    helicopterCount: armyTotals.helicopterCount,
    airplaneCount: armyTotals.airplaneCount,
    totalWeaponCount: armyTotals.totalWeaponCount,
    groups,
    weaponStacks: stacks,
    defaultGroupId: defaultGroup ? defaultGroup.id : null,
    unPurchasePolicy,
    createdAt: armyRow.created_at
  };
}

export { findSimulationArmyStructureById };
