function collectDescendantGroupIds(groups, rootGroupId) {
  const descendants = new Set();
  const queue = [Number(rootGroupId)];

  while (queue.length > 0) {
    const currentId = queue.shift();

    for (const group of groups) {
      if (Number(group.parentGroupId) !== Number(currentId)) {
        continue;
      }

      if (descendants.has(Number(group.id))) {
        continue;
      }

      descendants.add(Number(group.id));
      queue.push(Number(group.id));
    }
  }

  return descendants;
}

function resolveParentGroupOptions(groups, targetGroup) {
  const holdingGroups = groups.filter((group) => group.type === 'holding');

  if (!targetGroup) {
    return holdingGroups;
  }

  const blockedIds = collectDescendantGroupIds(groups, targetGroup.id);
  blockedIds.add(Number(targetGroup.id));

  return holdingGroups.filter((group) => !blockedIds.has(Number(group.id)));
}

export { collectDescendantGroupIds, resolveParentGroupOptions };
