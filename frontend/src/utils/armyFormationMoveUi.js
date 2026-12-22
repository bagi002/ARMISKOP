import { MAX_ARMY_DEPTH, hasNewDepthViolation } from '../../../shared/weapons/armyHierarchyPolicy.js';
import { resolveArmyGroupDisplayName } from './armyGroupNameUi.js';
import { distanceKm, resolveSpread } from './armyFormationPositionsUi.js';
import { listSubtree, listUnits } from './armyFormationBoardUi.js';

// Gdje izabrane grupe mogu preći (REQ-SW-1361): ista pravila koja provjerava server, sa razlogom zabrane.
const TOP_LEVEL = 'top';
const NEW_FORMATION = 'nova';
const toNode = (group) => ({
  id: Number(group.id), parentId: group.parentGroupId ?? null, type: group.type, isDefault: Boolean(group.isDefault), branchKind: group.branchKind ?? null
});

function resolveBranchId(index, group) {
  const seen = new Set();
  for (let current = group; current && !seen.has(Number(current.id)); current = index.groupsById.get(Number(current.parentGroupId))) {
    if (current.branchKind) return Number(current.id);
    seen.add(Number(current.id));
  }
  return null;
}

function resolveMoveError(index, rootIds, targetId) {
  const roots = rootIds.map((id) => index.groupsById.get(id));
  if (!roots.length) return 'Izaberi jedinicu ili formaciju.';
  if (roots.some((group) => group.branchKind)) return 'Vid vojske ostaje na vrhu vojske.';
  if (targetId !== null && rootIds.some((id) => listSubtree(index, id).includes(targetId))) return 'Formacija ne može preći sama u sebe.';
  if (roots.every((group) => (group.parentGroupId ?? null) === targetId)) return 'Izbor je već ovdje.';
  const before = index.groups.map(toNode);
  const after = before.map((node) => (rootIds.includes(node.id) ? { ...node, parentId: targetId } : node));
  return hasNewDepthViolation(before, after) ? `Najviše ${MAX_ARMY_DEPTH} nivoa ispod vojske.` : '';
}

// Nova formacija ispod parentId od izabranih grupa (REQ-SW-1370): isti razlozi zabrane kao kod premještanja.
function resolveCreateError(index, rootIds, parentId) {
  const roots = rootIds.map((id) => index.groupsById.get(id));
  if (!roots.length) return 'Izaberi jedinicu ili formaciju.';
  if (roots.some((group) => group.branchKind)) return 'Vid vojske ostaje na vrhu vojske.';
  if (parentId !== null && rootIds.some((id) => listSubtree(index, id).includes(parentId))) return 'Formacija ne može preći sama u sebe.';
  const before = index.groups.map(toNode);
  const after = [...before.map((node) => (rootIds.includes(node.id) ? { ...node, parentId: NEW_FORMATION } : node)), { id: NEW_FORMATION, parentId, type: 'holding' }];
  return hasNewDepthViolation(before, after) ? `Najviše ${MAX_ARMY_DEPTH} nivoa ispod vojske.` : '';
}

// Moguće formacije istog vida prve, pa po udaljenosti od izbora; nemoguće idu na kraj sa razlogom.
function listMoveTargets(index, rootIds, positions = null) {
  const units = rootIds.flatMap((id) => listUnits(index, id));
  const { center } = resolveSpread(units, positions);
  const branches = new Set(rootIds.map((id) => resolveBranchId(index, index.groupsById.get(id))));
  const moving = new Set(rootIds.flatMap((id) => listSubtree(index, id)));
  const targets = index.groups.filter((group) => group.type === 'holding' && !moving.has(Number(group.id))).map((group) => {
    const id = Number(group.id);
    return {
      id, name: resolveArmyGroupDisplayName(group), isBranch: Boolean(group.branchKind),
      memberCount: (index.childrenByParent.get(id) ?? []).length,
      km: group.branchKind ? null : distanceKm(center, resolveSpread(listUnits(index, id), positions).center),
      sameBranch: branches.has(resolveBranchId(index, group)),
      error: resolveMoveError(index, rootIds, id)
    };
  });
  targets.sort((left, right) => Number(Boolean(left.error)) - Number(Boolean(right.error)) || Number(right.sameBranch) - Number(left.sameBranch) || Number(left.isBranch) - Number(right.isBranch)
    || (left.km ?? Infinity) - (right.km ?? Infinity) || left.id - right.id);
  return [...targets, { id: TOP_LEVEL, name: 'Vrh vojske, bez formacije', isBranch: true, memberCount: null, km: null, sameBranch: false, error: resolveMoveError(index, rootIds, null) }];
}

const toParentId = (targetId) => (targetId === TOP_LEVEL ? null : Number(targetId));

export { TOP_LEVEL, listMoveTargets, resolveBranchId, resolveCreateError, resolveMoveError, toParentId };
