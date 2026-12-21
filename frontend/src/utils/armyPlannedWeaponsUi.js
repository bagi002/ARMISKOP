import { isOpenContract } from './armyProcurementUi';
import { buildChildrenByParent, resolveDescendantUnitGroups, resolveEvenDistributionPlan, resolveSubtreeGroupIds } from './armyWeaponTreeUi';

// Planirano = trenutno stanje + nepredate serije otvorenih ugovora, raspodeljene kao pri isporuci (REQ-SW-181).
const CATEGORY_COUNT_KEY = {
  small_arms: 'smallArmsCount',
  armored_vehicles: 'armoredVehicleCount',
  artillery: 'artilleryCount',
  tanks: 'tankCount',
  pvo: 'pvoCount',
  helicopters: 'helicopterCount',
  aircraft: 'airplaneCount'
};

function addIncoming(incomingByGroup, groupId, countKey, quantity) {
  if (quantity <= 0) return;
  const counts = incomingByGroup.get(groupId) ?? {};
  counts[countKey] = (counts[countKey] ?? 0) + quantity;
  incomingByGroup.set(groupId, counts);
}

function splitManualDistribution(manual, batches) {
  const remaining = manual.map((item) => ({ groupId: Number(item.groupId), quantity: Number(item.quantity || 0) }));
  return batches.map((batch) => {
    let need = Math.max(0, batch.quantity);
    const chunk = [];
    for (const item of remaining) {
      if (need <= 0) break;
      const take = Math.min(need, item.quantity);
      if (take > 0) {
        chunk.push({ groupId: item.groupId, quantity: take });
        item.quantity -= take;
        need -= take;
      }
    }
    return chunk;
  });
}

function resolveBatchChunks(contract, target, groups) {
  const batches = [...contract.batches].sort((left, right) => left.seq - right.seq);
  const isOpenBatch = (batch) => ['pending', 'ready'].includes(batch.status);
  if (target.type !== 'holding') {
    return batches.filter(isOpenBatch).map((batch) => [{ groupId: Number(target.id), quantity: batch.quantity }]);
  }
  const units = resolveDescendantUnitGroups(groups, target.id);
  const manual = Array.isArray(contract.holdingDistribution) ? contract.holdingDistribution : null;
  const manualTotal = manual ? manual.reduce((sum, item) => sum + Number(item.quantity || 0), 0) : 0;
  const unitIds = new Set(units.map((unit) => Number(unit.id)));
  if (manual && manualTotal === contract.quantity && manual.every((item) => unitIds.has(Number(item.groupId)))) {
    return splitManualDistribution(manual, batches).filter((_, index) => isOpenBatch(batches[index]));
  }
  return batches.filter(isOpenBatch).map((batch) => resolveEvenDistributionPlan(batch.quantity, units)
    .map((item) => ({ groupId: Number(item.group.id), quantity: item.quantity })));
}

function buildIncomingByGroup(contracts, groups, defaultGroupId) {
  const groupsById = new Map(groups.map((group) => [Number(group.id), group]));
  const incomingByGroup = new Map();
  for (const contract of contracts.filter(isOpenContract)) {
    const countKey = CATEGORY_COUNT_KEY[contract.category];
    const target = groupsById.get(Number(contract.groupId)) ?? groupsById.get(Number(defaultGroupId));
    if (!countKey || !target) continue;
    resolveBatchChunks(contract, target, groups).flat()
      .forEach((item) => addIncoming(incomingByGroup, item.groupId, countKey, item.quantity));
  }
  return incomingByGroup;
}

function sumCounts(countsList) {
  const totals = {};
  countsList.forEach((counts) => Object.entries(counts).forEach(([countKey, quantity]) => {
    totals[countKey] = (totals[countKey] ?? 0) + quantity;
  }));
  return totals;
}

// Map<groupId | rootNodeId, { [countKey]: kolicina na putu }> sa zbirom celog podstabla cvora.
function buildIncomingByNode(contracts, groups, defaultGroupId, rootNodeId) {
  const safeGroups = Array.isArray(groups) ? groups : [];
  const incomingByGroup = buildIncomingByGroup(Array.isArray(contracts) ? contracts : [], safeGroups, defaultGroupId);
  const childrenByParent = buildChildrenByParent(safeGroups);
  const incomingByNode = new Map([[rootNodeId, sumCounts([...incomingByGroup.values()])]]);
  for (const group of safeGroups) {
    const subtreeIds = [...resolveSubtreeGroupIds(childrenByParent, group.id)];
    incomingByNode.set(Number(group.id), sumCounts(subtreeIds.map((groupId) => incomingByGroup.get(groupId) ?? {})));
  }
  return incomingByNode;
}

// Očekivani borbeni poeni iz otvorenih (nepredatih) ugovora po kategoriji (REQ-SW-1339, #834).
function buildIncomingPointsByCategory(contracts) {
  const totals = new Map();
  for (const contract of (Array.isArray(contracts) ? contracts : []).filter(isOpenContract)) {
    const unitPoints = Number(contract.unitPoints);
    if (!contract.category || !Number.isFinite(unitPoints) || unitPoints <= 0) continue;
    const openQty = (Array.isArray(contract.batches) ? contract.batches : [])
      .filter((batch) => ['pending', 'ready'].includes(batch.status))
      .reduce((sum, batch) => sum + Math.max(0, Number(batch.quantity) || 0), 0);
    if (openQty > 0) totals.set(contract.category, (totals.get(contract.category) ?? 0) + openQty * unitPoints);
  }
  return totals;
}

export { buildIncomingByNode, buildIncomingPointsByCategory };
