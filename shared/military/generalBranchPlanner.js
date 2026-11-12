import { buildHierarchy } from '../weapons/armyHierarchyPolicy.js';
import { REQUIRED_BRANCHES, resolveBranchLabel, resolveGroupBranch } from '../weapons/armyBranchPolicy.js';

// Vidovi vojske kod generala (REQ-SW-470): svaka vojska ima KoV i RV i PVO, a sve grupe na vrhu vojske
// (osim Rezerve) idu u svoj vid. Vraca [{ kind: 'branch_create' | 'branch_assign', ... }].
function toNode(group) {
  return {
    id: group.id, parentId: group.parentId, type: group.type, unitType: group.unitType ?? null,
    personnel: group.personnel ?? 0, isDefault: Boolean(group.isDefault), branchKind: group.branchKind ?? null
  };
}

function planBranches(army) {
  const groups = army.groups ?? [];
  const existing = new Set(groups.filter((group) => group.branchKind).map((group) => group.branchKind));
  const actions = REQUIRED_BRANCHES.filter((kind) => !existing.has(kind)).map((kind) => ({
    kind: 'branch_create', branchKind: kind, name: resolveBranchLabel(kind), reason: `Novi vid vojske: ${resolveBranchLabel(kind)}`
  }));
  const hierarchy = buildHierarchy(groups.map(toNode));
  groups.filter((group) => group.parentId === null && !group.isDefault && !group.branchKind).forEach((group) => {
    const node = hierarchy.byId.get(String(group.id));
    if (!node) return;
    const branchKind = resolveGroupBranch(hierarchy, node);
    actions.push({ kind: 'branch_assign', groupId: group.id, branchKind, reason: `${group.name} u vid ${resolveBranchLabel(branchKind)}` });
  });
  return actions;
}

export { planBranches };
