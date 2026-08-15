import { groundOccupationCategories } from '../combat/combatCategories.js';

function buildChildIndex(groupRows) {
  const childIdsByParentId = new Map();

  for (const groupRow of groupRows) {
    const parentId = groupRow.parent_group_id === null ? null : Number(groupRow.parent_group_id);

    if (parentId === null) {
      continue;
    }

    if (!childIdsByParentId.has(parentId)) {
      childIdsByParentId.set(parentId, []);
    }

    childIdsByParentId.get(parentId).push(Number(groupRow.id));
  }

  return childIdsByParentId;
}

function collectSubtreeIds(rootGroupId, childIdsByParentId) {
  const subtreeIds = [];
  const pending = [Number(rootGroupId)];

  while (pending.length > 0) {
    const groupId = pending.pop();
    subtreeIds.push(groupId);
    pending.push(...(childIdsByParentId.get(groupId) ?? []));
  }

  return subtreeIds;
}

function expandGroupSelections(selectedGroupIds, groupRows) {
  const groupRowById = new Map(groupRows.map((groupRow) => [Number(groupRow.id), groupRow]));
  const childIdsByParentId = buildChildIndex(groupRows);
  const selectedIds = selectedGroupIds.map(Number);
  const selectedIdSet = new Set(selectedIds);
  const unitGroupIds = [];
  const seenUnitIds = new Set();

  for (const selectedId of selectedIds) {
    const subtreeIds = collectSubtreeIds(selectedId, childIdsByParentId);

    for (const descendantId of subtreeIds) {
      if (descendantId !== selectedId && selectedIdSet.has(descendantId)) {
        return {
          error: 'overlapping_selection',
          overlappingGroupId: descendantId,
          unitGroupIds: []
        };
      }
    }

    for (const groupId of subtreeIds) {
      const groupRow = groupRowById.get(groupId);

      if (!groupRow || groupRow.group_type !== 'unit' || seenUnitIds.has(groupId)) {
        continue;
      }

      seenUnitIds.add(groupId);
      unitGroupIds.push(groupId);
    }
  }

  return { error: null, overlappingGroupId: null, unitGroupIds: unitGroupIds.sort((left, right) => left - right) };
}

function summarizeSelectionStrength(stackRows) {
  let totalQuantity = 0;
  let groundOccupationQuantity = 0;

  for (const stackRow of stackRows) {
    const quantity = Number(stackRow.quantity) || 0;
    totalQuantity += quantity;

    if (groundOccupationCategories.has(stackRow.category)) {
      groundOccupationQuantity += quantity;
    }
  }

  return { totalQuantity, groundOccupationQuantity };
}

export { expandGroupSelections, summarizeSelectionStrength };
