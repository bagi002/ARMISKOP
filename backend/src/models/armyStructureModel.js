import {
  armyCategoryCountKeyByValue,
  armyCategoryCountKeys,
  createEmptyCategoryCounts,
  normalizeArmyWeaponStackRow
} from './armyWeaponStackModel.js';
import { resolveStackReadiness, resolveStackUpkeep } from '../../../shared/weapons/armyReadinessPolicy.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { attachGroupStaffing, normalizeGroupStaffing } from './armyGroupStaffingModel.js';
import { attachGroupNaming } from './armyGroupNamingModel.js';
import { parseArea } from '../../../shared/military/formationArea.js';

function normalizeArmyGroupRow(row) {
  const parentGroupId = row.parent_group_id === null || row.parent_group_id === undefined ? null : Number(row.parent_group_id);

  return {
    id: row.id,
    simulationId: row.simulation_id,
    armyId: row.army_id,
    parentGroupId,
    type: row.group_type,
    name: row.name,
    isDefault: Boolean(Number(row.is_default ?? 0)),
    branchKind: row.branch_kind ?? null,
    mapArea: parseArea(row.map_area),
    ...normalizeGroupStaffing(row),
    weaponStacks: [],
    childGroupIds: [],
    depth: 0,
    directPoints: 0,
    points: 0,
    directTotalWeaponCount: 0,
    totalWeaponCount: 0,
    directCategoryPoints: {},
    categoryPoints: {},
    ...createEmptyCategoryCounts()
  };
}

function assignArmyGroupChildren(groupsById) {
  const rootIds = [];

  for (const group of groupsById.values()) {
    if (group.parentGroupId !== null && groupsById.has(group.parentGroupId)) {
      groupsById.get(group.parentGroupId).childGroupIds.push(group.id);
      continue;
    }

    rootIds.push(group.id);
  }

  return rootIds;
}

function addCategoryPoints(target, category, points) {
  target[category] = (target[category] ?? 0) + Number(points ?? 0);
}

function addStackToGroup(group, stack) {
  group.weaponStacks.push(stack);
  group.directTotalWeaponCount += stack.quantity;
  group.directPoints += stack.totalPoints;
  addCategoryPoints(group.directCategoryPoints, stack.category, stack.totalPoints);

  const countKey = armyCategoryCountKeyByValue[stack.category];

  if (countKey) {
    group[countKey] += stack.quantity;
  }
}

function mergeCategoryCounts(target, source) {
  for (const key of armyCategoryCountKeys) {
    target[key] += source[key];
  }
}

function computeGroupTotals(groupsById, group) {
  const aggregatedCounts = createEmptyCategoryCounts();
  mergeCategoryCounts(aggregatedCounts, group);
  let totalWeapons = group.directTotalWeaponCount;
  let totalPoints = group.directPoints;
  const categoryPoints = { ...group.directCategoryPoints };

  for (const childGroupId of group.childGroupIds) {
    const childGroup = groupsById.get(childGroupId);

    if (!childGroup) {
      continue;
    }

    computeGroupTotals(groupsById, childGroup);
    mergeCategoryCounts(aggregatedCounts, childGroup);
    totalWeapons += childGroup.totalWeaponCount;
    totalPoints += childGroup.points;
    Object.entries(childGroup.categoryPoints).forEach(([category, points]) => addCategoryPoints(categoryPoints, category, points));
  }

  for (const key of armyCategoryCountKeys) {
    group[key] = aggregatedCounts[key];
  }

  group.totalWeaponCount = totalWeapons;
  group.points = totalPoints;
  group.categoryPoints = categoryPoints;
}

function buildArmyGroupTree(groupRows, stackRows, { armyCostFactor = 1, modernizationCostFactor = armyCostFactor } = {}) {
  const zones = resolveGroupZones(groupRows);
  const groupsById = new Map(groupRows.map((row) => {
    const zone = resolveGroupZone(zones, row.id);
    return [row.id, {
      ...normalizeArmyGroupRow(row),
      isReserve: zone.zone === 'reserve',
      zone: zone.zone,
      zonePhase: zone.phase,
      zoneReadyTurn: zone.readyTurn,
      zoneOwnerGroupId: zone.ownerGroupId,
      formationStatus: row.formation_status ?? null,
      formationReadyTurn: row.formation_ready_turn === null || row.formation_ready_turn === undefined ? null : Number(row.formation_ready_turn)
    }];
  }));
  const stacks = stackRows.map((row) => {
    const stack = normalizeArmyWeaponStackRow(row);
    const groupZone = resolveGroupZone(zones, stack.groupId);
    const readiness = resolveStackReadiness(groupZone, stack.transitKind);
    // Vojna tehnika (REQ-SW-1698): ista cijena koju naplaćuju obračun i modernizacija.
    return {
      ...stack, zone: groupZone.zone, readiness, upkeepPerTurn: resolveStackUpkeep(stack, readiness) * armyCostFactor,
      modernizationUnitCost: stack.modernizationUnitCost * modernizationCostFactor
    };
  });

  for (const stack of stacks) {
    const group = groupsById.get(stack.groupId);

    if (!group) {
      continue;
    }

    addStackToGroup(group, stack);
  }

  const rootGroupIds = assignArmyGroupChildren(groupsById);

  for (const rootGroupId of rootGroupIds) {
    const rootGroup = groupsById.get(rootGroupId);

    if (rootGroup) {
      computeGroupTotals(groupsById, rootGroup);
    }
  }
  attachGroupStaffing(groupsById);
  attachGroupNaming(groupsById, groupRows);

  const orderedGroups = [];
  const visited = new Set();

  function visit(groupId, depth) {
    const group = groupsById.get(groupId);

    if (!group || visited.has(groupId)) {
      return;
    }

    visited.add(groupId);
    group.depth = depth;
    orderedGroups.push(group);

    const orderedChildren = [...group.childGroupIds].sort((left, right) => left - right);

    for (const childId of orderedChildren) {
      visit(childId, depth + 1);
    }
  }

  const sortedRootIds = [...rootGroupIds].sort((left, right) => left - right);

  for (const rootGroupId of sortedRootIds) {
    visit(rootGroupId, 0);
  }

  for (const orphanGroupId of [...groupsById.keys()].sort((left, right) => left - right)) {
    visit(orphanGroupId, 0);
  }

  return {
    groups: orderedGroups,
    stacks
  };
}

export { addCategoryPoints, buildArmyGroupTree };
