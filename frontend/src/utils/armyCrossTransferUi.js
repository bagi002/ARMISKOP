import { buildChildrenByParent, resolveSubtreeGroupIds } from './armyWeaponTreeUi';

function resolveGroupTransferSummary(groups, group) {
  if (!group) {
    return null;
  }

  const childrenByParent = buildChildrenByParent(groups);
  const subtreeGroupIds = resolveSubtreeGroupIds(childrenByParent, group.id);
  const descendantGroups = groups.filter(
    (item) => subtreeGroupIds.has(Number(item.id)) && Number(item.id) !== Number(group.id)
  );

  return {
    descendantCount: descendantGroups.length,
    holdingCount: descendantGroups.filter((item) => item.type === 'holding').length,
    unitCount: descendantGroups.filter((item) => item.type === 'unit').length,
    totalWeaponCount: Number(group.totalWeaponCount ?? 0),
    points: Number(group.points ?? 0)
  };
}

function resolveHoldingGroupOptions(groups) {
  return groups.filter((group) => group.type === 'holding');
}

function resolveGroupTransferBlockReason(group) {
  if (!group || group.isArmyRoot) {
    return 'Izaberi grupu ili jedinicu u strukturi vojske da bi je prebacio u drugu vojsku.';
  }

  if (group.isDefault) {
    return 'Default grupa "Rezerva" ne moze biti prebacena u drugu vojsku.';
  }

  return '';
}

export { resolveGroupTransferBlockReason, resolveGroupTransferSummary, resolveHoldingGroupOptions };
