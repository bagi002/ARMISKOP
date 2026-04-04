function sortByIdAscending(left, right) {
  return Number(left.id) - Number(right.id);
}

function buildChildrenByParent(groups) {
  const map = new Map();

  for (const group of groups) {
    const parentId = group.parentGroupId === null ? null : Number(group.parentGroupId);

    if (!map.has(parentId)) {
      map.set(parentId, []);
    }

    map.get(parentId).push(group);
  }

  for (const children of map.values()) {
    children.sort(sortByIdAscending);
  }

  return map;
}

function resolveVisibleGroups(groups, childrenByParent, expandedTreeIds) {
  const visited = new Set();
  const ordered = [];
  const groupsById = new Map(groups.map((group) => [Number(group.id), group]));

  function visit(group) {
    if (!group || visited.has(Number(group.id))) {
      return;
    }

    visited.add(Number(group.id));
    ordered.push(group);

    if (!expandedTreeIds.has(Number(group.id))) {
      return;
    }

    for (const child of childrenByParent.get(Number(group.id)) ?? []) {
      visit(child);
    }
  }

  for (const rootGroup of childrenByParent.get(null) ?? []) {
    visit(rootGroup);
  }

  for (const group of [...groups].sort(sortByIdAscending)) {
    const parentId = group.parentGroupId === null ? null : Number(group.parentGroupId);
    const hasParentInTree = parentId !== null && groupsById.has(parentId);

    if (!hasParentInTree) {
      visit(group);
    }
  }

  return ordered;
}

function resolveSubtreeGroupIds(childrenByParent, rootGroupId) {
  const groupIds = new Set([Number(rootGroupId)]);
  const queue = [Number(rootGroupId)];

  while (queue.length > 0) {
    const currentId = queue.shift();

    for (const child of childrenByParent.get(Number(currentId)) ?? []) {
      if (groupIds.has(Number(child.id))) {
        continue;
      }

      groupIds.add(Number(child.id));
      queue.push(Number(child.id));
    }
  }

  return groupIds;
}

function groupStacksByCategory(stacks) {
  const grouped = new Map();

  for (const stack of stacks) {
    const category = stack.categoryLabel ?? stack.category ?? 'Nedefinisano';

    if (!grouped.has(category)) {
      grouped.set(category, []);
    }

    grouped.get(category).push(stack);
  }

  return [...grouped.entries()].sort((left, right) => left[0].localeCompare(right[0], 'sr'));
}

function resolveDescendantUnitGroups(groups, holdingGroupId) {
  const childrenByParent = buildChildrenByParent(groups);
  const queue = [Number(holdingGroupId)];
  const visited = new Set();
  const unitGroups = [];

  while (queue.length > 0) {
    const currentId = queue.shift();

    if (visited.has(currentId)) {
      continue;
    }

    visited.add(currentId);

    for (const child of childrenByParent.get(currentId) ?? []) {
      if (child.type === 'unit') {
        unitGroups.push(child);
        continue;
      }

      if (child.type === 'holding') {
        queue.push(Number(child.id));
      }
    }
  }

  return unitGroups;
}

function resolveEvenDistributionPlan(quantity, unitGroups) {
  if (!Array.isArray(unitGroups) || unitGroups.length === 0) {
    return [];
  }

  const normalizedQuantity = Number(quantity);
  const baseQuantity = Math.floor(normalizedQuantity / unitGroups.length);
  let remainder = normalizedQuantity % unitGroups.length;
  const plan = [];

  for (const unitGroup of unitGroups) {
    const itemQuantity = baseQuantity + (remainder > 0 ? 1 : 0);

    if (itemQuantity > 0) {
      plan.push({
        group: unitGroup,
        quantity: itemQuantity
      });
    }

    if (remainder > 0) {
      remainder -= 1;
    }
  }

  return plan;
}

export {
  buildChildrenByParent,
  groupStacksByCategory,
  resolveDescendantUnitGroups,
  resolveEvenDistributionPlan,
  resolveSubtreeGroupIds,
  resolveVisibleGroups
};
