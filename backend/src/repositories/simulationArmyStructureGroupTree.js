function resolveChildGroupRowsByParent(groupRows) {
  const childRowsByParent = new Map();

  for (const groupRow of groupRows) {
    const parentId = groupRow.parent_group_id === null ? null : Number(groupRow.parent_group_id);

    if (!childRowsByParent.has(parentId)) {
      childRowsByParent.set(parentId, []);
    }

    childRowsByParent.get(parentId).push(groupRow);
  }

  return childRowsByParent;
}

function resolveDescendantGroupIds(groupRows, groupId) {
  const childRowsByParent = resolveChildGroupRowsByParent(groupRows);
  const descendantIds = new Set();
  const queue = [Number(groupId)];

  while (queue.length > 0) {
    const currentId = queue.shift();

    for (const childRow of childRowsByParent.get(currentId) ?? []) {
      const childId = Number(childRow.id);

      if (descendantIds.has(childId)) {
        continue;
      }

      descendantIds.add(childId);
      queue.push(childId);
    }
  }

  return descendantIds;
}

export { resolveChildGroupRowsByParent, resolveDescendantGroupIds };
