import { armyCategoryLabelByValue } from './armyWeaponStackModel.js';
import { groundOccupationCategories } from '../combat/combatCategories.js';

const EMPTY_SYMBOL_FIELDS = Object.freeze({ nameLevel: null, nameNumber: null, unitType: null, dominantUnitTypes: [] });

// symbol: polja NATO oznake (REQ-SW-333) iz plana naziva cijele vojske.
function createGroupNode(groupRow, symbol = EMPTY_SYMBOL_FIELDS) {
  return {
    ...symbol,
    id: Number(groupRow.id),
    armyId: Number(groupRow.army_id),
    parentGroupId: groupRow.parent_group_id === null ? null : Number(groupRow.parent_group_id),
    type: groupRow.group_type,
    name: groupRow.name,
    depth: 0,
    childGroupIds: [],
    directQuantity: 0,
    directPoints: 0,
    totalQuantity: 0,
    totalPoints: 0,
    groundOccupationQuantity: 0,
    categories: [],
    engagedBattleId: null,
    engagedBattleName: null,
    hasEngagedDescendant: false
  };
}

function accumulateGroupTotals(nodesById, node) {
  node.totalQuantity = node.directQuantity;
  node.totalPoints = node.directPoints;

  for (const childId of node.childGroupIds) {
    const childNode = nodesById.get(childId);

    if (!childNode) {
      continue;
    }

    accumulateGroupTotals(nodesById, childNode);
    node.totalQuantity += childNode.totalQuantity;
    node.totalPoints += childNode.totalPoints;
    node.groundOccupationQuantity += childNode.groundOccupationQuantity;
    node.hasEngagedDescendant =
      node.hasEngagedDescendant || childNode.hasEngagedDescendant || childNode.engagedBattleId !== null;
  }
}

function orderGroupNodes(nodesById, rootIds) {
  const ordered = [];

  const visit = (groupId, depth) => {
    const node = nodesById.get(groupId);

    if (!node) {
      return;
    }

    node.depth = depth;
    ordered.push(node);

    for (const childId of [...node.childGroupIds].sort((left, right) => left - right)) {
      visit(childId, depth + 1);
    }
  };

  for (const rootId of [...rootIds].sort((left, right) => left - right)) {
    visit(rootId, 0);
  }

  return ordered;
}

function applyCategorySummaries(nodesById, summaryRows) {
  for (const summaryRow of summaryRows) {
    const node = nodesById.get(Number(summaryRow.group_id));

    if (!node) {
      continue;
    }

    const quantity = Number(summaryRow.quantity ?? 0);
    node.directQuantity += quantity;
    node.directPoints += Number(summaryRow.points ?? 0);
    node.categories.push({
      category: summaryRow.category,
      label: armyCategoryLabelByValue[summaryRow.category] ?? summaryRow.category,
      quantity
    });

    if (groundOccupationCategories.has(summaryRow.category)) {
      node.groundOccupationQuantity += quantity;
    }
  }
}

function buildArmyForceTree(armyRow, groupRows, summaryRows, engagementByGroupId, symbolByGroupId = new Map()) {
  const nodesById = new Map(groupRows.map((groupRow) => [
    Number(groupRow.id),
    createGroupNode(groupRow, symbolByGroupId.get(Number(groupRow.id)) ?? EMPTY_SYMBOL_FIELDS)
  ]));
  applyCategorySummaries(nodesById, summaryRows);

  const rootIds = [];

  for (const node of nodesById.values()) {
    const engagement = engagementByGroupId.get(node.id);

    if (engagement) {
      node.engagedBattleId = engagement.battleId;
      node.engagedBattleName = engagement.battleName;
    }

    if (node.parentGroupId !== null && nodesById.has(node.parentGroupId)) {
      nodesById.get(node.parentGroupId).childGroupIds.push(node.id);
      continue;
    }

    rootIds.push(node.id);
  }

  for (const rootId of rootIds) {
    accumulateGroupTotals(nodesById, nodesById.get(rootId));
  }

  return {
    id: Number(armyRow.id),
    stateId: Number(armyRow.state_id),
    name: armyRow.name,
    groups: orderGroupNodes(nodesById, rootIds)
  };
}

export { buildArmyForceTree };
