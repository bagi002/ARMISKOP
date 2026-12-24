import { listArmyGroupRows } from './simulationArmyStructureShared.js';
import { upsertWeaponStackInGroup } from './simulationArmyStructureWriteHelpers.js';
import { capacityExceededError, findArmyReserveGroupId, planCapacityAwareDistribution } from './simulationArmyCapacityRepository.js';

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
        // Korumpirano stablo: jedinica sa podjedinicama (REQ-SW-541).
        queue.push(Number(childRow.id));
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
    throw new Error('Holding grupa nema nijednu jedinicu u koju se naoružanje može raspodijeliti.');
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

function resolveManualDistributionPlan(totalQuantity, unitGroupIds, requestedDistribution) {
  const normalizedTotal = Number(totalQuantity);
  const allowedUnitIds = new Set(unitGroupIds.map((groupId) => Number(groupId)));
  const seenUnitIds = new Set();
  const plan = [];
  let assignedTotal = 0;

  for (const item of requestedDistribution) {
    const groupId = Number(item.groupId);
    const quantity = Number(item.quantity);

    if (!allowedUnitIds.has(groupId)) {
      throw new Error('Ručna raspodjela sadrži jedinicu van ciljnog holding podstabla.');
    }

    if (seenUnitIds.has(groupId)) {
      throw new Error('Ručna raspodjela ne smije imati duplikate jedinica.');
    }

    seenUnitIds.add(groupId);
    assignedTotal += quantity;

    if (quantity > 0) {
      plan.push({ groupId, quantity });
    }
  }

  if (plan.length === 0) {
    throw new Error('Ručna raspodjela mora imati bar jednu jedinicu sa količinom.');
  }

  if (assignedTotal !== normalizedTotal) {
    throw new Error('Zbir ručne raspodjele mora biti jednak ukupnoj količini.');
  }

  return plan;
}

function resolveDistributionPlan(totalQuantity, unitGroupIds, requestedDistribution) {
  if (Array.isArray(requestedDistribution) && requestedDistribution.length > 0) {
    return resolveManualDistributionPlan(totalQuantity, unitGroupIds, requestedDistribution);
  }

  return resolveEvenDistributionPlan(totalQuantity, unitGroupIds);
}

// Bez rucne raspodele kolicina se dijeli do slobodnog mjesta svake jedinice (REQ-SW-318); ostatak po nacinu capacity.
async function distributeWeaponStackAcrossUnits(
  simulationId,
  armyId,
  unitGroupIds,
  stackSignature,
  totalQuantity,
  requestedDistribution = null,
  { capacity = 'strict' } = {}
) {
  if (Array.isArray(requestedDistribution) && requestedDistribution.length > 0) {
    for (const item of resolveDistributionPlan(totalQuantity, unitGroupIds, requestedDistribution)) {
      await upsertWeaponStackInGroup(simulationId, armyId, item.groupId, stackSignature, item.quantity, { capacity });
    }
    return;
  }

  const { plan, overflow } = await planCapacityAwareDistribution(simulationId, armyId, unitGroupIds, stackSignature.category, totalQuantity);
  if (overflow > 0) {
    const reserveGroupId = capacity === 'overflow' ? await findArmyReserveGroupId(simulationId, armyId) : null;
    if (!reserveGroupId) throw capacityExceededError('holdinga', stackSignature.category, Number(totalQuantity) - overflow);
    await upsertWeaponStackInGroup(simulationId, armyId, reserveGroupId, stackSignature, overflow, { capacity: 'skip' });
  }
  for (const item of plan) {
    await upsertWeaponStackInGroup(simulationId, armyId, item.groupId, stackSignature, item.quantity, { capacity });
  }
}

export {
  distributeWeaponStackAcrossUnits,
  findDescendantUnitGroupIds,
  findRequiredUnitTargetsForHolding,
  resolveDistributionPlan,
  resolveEvenDistributionPlan
};
