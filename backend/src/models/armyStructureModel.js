import {
  armyCategoryCountKeyByValue,
  armyCategoryCountKeys,
  createEmptyCategoryCounts,
  normalizeArmyWeaponStackRow
} from './armyWeaponStackModel.js';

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
    weaponStacks: [],
    childGroupIds: [],
    depth: 0,
    directPoints: 0,
    points: 0,
    directTotalWeaponCount: 0,
    totalWeaponCount: 0,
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

function addStackToGroup(group, stack) {
  group.weaponStacks.push(stack);
  group.directTotalWeaponCount += stack.quantity;
  group.directPoints += stack.totalPoints;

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

  for (const childGroupId of group.childGroupIds) {
    const childGroup = groupsById.get(childGroupId);

    if (!childGroup) {
      continue;
    }

    computeGroupTotals(groupsById, childGroup);
    mergeCategoryCounts(aggregatedCounts, childGroup);
    totalWeapons += childGroup.totalWeaponCount;
    totalPoints += childGroup.points;
  }

  for (const key of armyCategoryCountKeys) {
    group[key] = aggregatedCounts[key];
  }

  group.totalWeaponCount = totalWeapons;
  group.points = totalPoints;
}

function buildArmyGroupTree(groupRows, stackRows) {
  const groupsById = new Map(groupRows.map((row) => [row.id, normalizeArmyGroupRow(row)]));
  const stacks = stackRows.map(normalizeArmyWeaponStackRow);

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

export { buildArmyGroupTree };
