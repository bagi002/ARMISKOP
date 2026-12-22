import { buildChildrenByParent, resolveSubtreeGroupIds } from './armyWeaponTreeUi';
import { resolveArmyGroupDisplayName } from './armyGroupNameUi';

const ARMY_ROOT_NODE_ID = 'army-root';

function normalizeSearchTerm(value) {
  return String(value ?? '')
    .trim()
    .toLocaleLowerCase('sr');
}

function buildArmyStructureIndex(groups) {
  const safeGroups = Array.isArray(groups) ? groups : [];
  const groupsById = new Map(safeGroups.map((group) => [Number(group.id), group]));
  const childrenByParent = buildChildrenByParent(safeGroups);
  const rootGroups = safeGroups
    .filter((group) => group.parentGroupId === null || !groupsById.has(Number(group.parentGroupId)))
    .sort((left, right) => Number(left.id) - Number(right.id));

  return { childrenByParent, groups: safeGroups, groupsById, rootGroups };
}

function resolveChildGroups(index, groupId) {
  return index.childrenByParent.get(Number(groupId)) ?? [];
}

function resolveNodeChildGroups(index, node) {
  if (!node) {
    return [];
  }

  return node.isArmyRoot ? index.rootGroups : resolveChildGroups(index, node.id);
}

function resolveGroupDeleteError(group, childCount) {
  if (group.isDefault) {
    return 'Glavna rezerva se ne briše';
  }

  if (group.type === 'holding' && childCount > 0) {
    return 'Grupa ima podgrupe/jedinice';
  }

  if (Number(group.directTotalWeaponCount ?? 0) > 0) {
    return group.type === 'unit' ? 'Jedinica ima naoružanje' : 'Grupa ima naoružanje bez podređenih';
  }

  return '';
}

function resolveArmyRootNode(army) {
  return {
    id: ARMY_ROOT_NODE_ID,
    name: army?.name ?? 'Vojska',
    type: 'army',
    isArmyRoot: true,
    isDefault: false,
    depth: -1,
    points: Number(army?.points ?? 0),
    categoryPoints: army?.categoryPoints ?? {},
    totalWeaponCount: Number(army?.totalWeaponCount ?? 0),
    directTotalWeaponCount: 0,
    personnel: Number(army?.personnel ?? 0),
    totalPersonnel: Number(army?.personnel ?? 0),
    totalSoldiers: Number(army?.soldiers ?? 0),
    smallArmsCount: Number(army?.smallArmsCount ?? 0),
    armoredVehicleCount: Number(army?.armoredVehicleCount ?? 0),
    artilleryCount: Number(army?.artilleryCount ?? 0),
    tankCount: Number(army?.tankCount ?? 0),
    pvoCount: Number(army?.pvoCount ?? 0),
    helicopterCount: Number(army?.helicopterCount ?? 0),
    airplaneCount: Number(army?.airplaneCount ?? 0)
  };
}

function resolveNodeBreadcrumb(index, rootNode, nodeId) {
  const trail = [{ id: ARMY_ROOT_NODE_ID, name: rootNode.name }];

  if (nodeId === ARMY_ROOT_NODE_ID) {
    return trail;
  }

  const ancestors = [];
  const visited = new Set();
  let current = index.groupsById.get(Number(nodeId)) ?? null;

  while (current && !visited.has(Number(current.id))) {
    visited.add(Number(current.id));
    ancestors.unshift({ id: Number(current.id), name: resolveArmyGroupDisplayName(current) });
    current = current.parentGroupId === null ? null : index.groupsById.get(Number(current.parentGroupId)) ?? null;
  }

  return [...trail, ...ancestors];
}

function resolveExpandableGroupIds(index) {
  const expandableIds = new Set();

  for (const group of index.groups) {
    if (resolveChildGroups(index, group.id).length > 0) {
      expandableIds.add(Number(group.id));
    }
  }

  return expandableIds;
}

function resolveStructureSearchResult(index, searchTerm) {
  const normalizedTerm = normalizeSearchTerm(searchTerm);

  if (!normalizedTerm) {
    return null;
  }

  const matchedIds = new Set();
  const ancestorIds = new Set();

  for (const group of index.groups) {
    if (!normalizeSearchTerm(group.name).includes(normalizedTerm)) {
      continue;
    }

    matchedIds.add(Number(group.id));

    const visited = new Set([Number(group.id)]);
    let current = group.parentGroupId === null ? null : index.groupsById.get(Number(group.parentGroupId)) ?? null;

    while (current && !visited.has(Number(current.id))) {
      visited.add(Number(current.id));
      ancestorIds.add(Number(current.id));
      current = current.parentGroupId === null ? null : index.groupsById.get(Number(current.parentGroupId)) ?? null;
    }
  }

  return { ancestorIds, matchedIds };
}

function resolveArmyTreeDropError(index, sourceGroupId, targetParentGroupId) {
  const sourceGroup = index.groupsById.get(Number(sourceGroupId));

  if (!sourceGroup) {
    return 'Grupa ili jedinica za premještanje nije pronađena.';
  }

  const currentParentId = sourceGroup.parentGroupId === null ? null : Number(sourceGroup.parentGroupId);
  const normalizedTargetId = targetParentGroupId === null ? null : Number(targetParentGroupId);

  if (currentParentId === normalizedTargetId) {
    return 'Čvor se već nalazi na izabranom mjestu.';
  }

  if (normalizedTargetId === null) {
    return '';
  }

  const targetGroup = index.groupsById.get(normalizedTargetId);

  if (!targetGroup) {
    return 'Ciljna grupa nije pronađena.';
  }

  const sourceSubtreeIds = resolveSubtreeGroupIds(index.childrenByParent, sourceGroup.id);

  if (sourceSubtreeIds.has(normalizedTargetId)) {
    return 'Čvor se ne može premjestiti u sopstveno podstablo.';
  }

  if (targetGroup.type !== 'holding') {
    return 'Izabrana stavka mora biti grupa.';
  }

  return '';
}

function resolveNodeStackScope(index, stacks, node) {
  const safeStacks = Array.isArray(stacks) ? stacks : [];

  if (!node || node.isArmyRoot) {
    return safeStacks;
  }

  const subtreeGroupIds = resolveSubtreeGroupIds(index.childrenByParent, node.id);
  return safeStacks.filter((stack) => subtreeGroupIds.has(Number(stack.groupId)));
}

export {
  ARMY_ROOT_NODE_ID,
  buildArmyStructureIndex,
  normalizeSearchTerm,
  resolveArmyRootNode,
  resolveArmyTreeDropError,
  resolveChildGroups,
  resolveExpandableGroupIds,
  resolveGroupDeleteError,
  resolveNodeBreadcrumb,
  resolveNodeChildGroups,
  resolveNodeStackScope,
  resolveStructureSearchResult
};
