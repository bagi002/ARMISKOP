import { listArmyGroupRows } from './simulationArmyStructureShared.js';
import { upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';

function resolveChildrenByParent(rows) {
  const map = new Map();

  for (const row of rows) {
    const parentId = row.parent_group_id === null ? null : Number(row.parent_group_id);

    if (!map.has(parentId)) {
      map.set(parentId, []);
    }

    map.get(parentId).push(row);
  }

  for (const children of map.values()) {
    children.sort((left, right) => Number(left.id) - Number(right.id));
  }

  return map;
}

async function findDescendantUnitGroupIds(simulationId, armyId, holdingGroupId) {
  const groupRows = await listArmyGroupRows(simulationId, armyId);
  const childrenByParent = resolveChildrenByParent(groupRows);
  const unitGroupIds = [];
  const queue = [Number(holdingGroupId)];
  const visited = new Set();

  while (queue.length > 0) {
    const currentId = queue.shift();

    if (visited.has(currentId)) {
      continue;
    }

    visited.add(currentId);

    for (const childRow of childrenByParent.get(currentId) ?? []) {
      if (childRow.group_type === 'unit') {
        unitGroupIds.push(Number(childRow.id));
        continue;
      }

      if (childRow.group_type === 'holding') {
        queue.push(Number(childRow.id));
      }
    }
  }

  return unitGroupIds;
}

async function findRequiredUnitTargetsForHolding(simulationId, armyId, holdingGroupId) {
  const descendantUnitGroupIds = await findDescendantUnitGroupIds(simulationId, armyId, holdingGroupId);

  if (descendantUnitGroupIds.length === 0) {
    throw new Error('Holding grupa nema nijednu jedinicu u koju se naoruzanje moze raspodeliti.');
  }

  return descendantUnitGroupIds;
}

function resolveEvenDistributionPlan(totalQuantity, unitGroupIds) {
  if (!Array.isArray(unitGroupIds) || unitGroupIds.length === 0) {
    return [];
  }

  const normalizedTotal = Number(totalQuantity);
  const count = unitGroupIds.length;
  const baseQuantity = Math.floor(normalizedTotal / count);
  let remainder = normalizedTotal % count;
  const plan = [];

  for (const unitGroupId of unitGroupIds) {
    const quantity = baseQuantity + (remainder > 0 ? 1 : 0);

    if (quantity > 0) {
      plan.push({
        groupId: Number(unitGroupId),
        quantity
      });
    }

    if (remainder > 0) {
      remainder -= 1;
    }
  }

  return plan;
}

async function distributeWeaponStackAcrossUnits(simulationId, armyId, unitGroupIds, stackSignature, totalQuantity) {
  const distributionPlan = resolveEvenDistributionPlan(totalQuantity, unitGroupIds);

  for (const item of distributionPlan) {
    await upsertWeaponStackInGroup(simulationId, armyId, item.groupId, stackSignature, item.quantity);
  }
}

export {
  distributeWeaponStackAcrossUnits,
  findDescendantUnitGroupIds,
  findRequiredUnitTargetsForHolding,
  resolveEvenDistributionPlan
};
