import { planArmyGroupNames } from '../../../shared/weapons/unitNamingPolicy.js';

const DRAFT_NODE_ID = '__draft__';

// Grupe iz odgovora strukture -> cvorovi sablona naziva (REQ-SW-326, REQ-SW-330).
function toNamingNodes(groups) {
  return (groups ?? []).map((group) => ({
    id: Number(group.id),
    parentId: group.parentGroupId === null || group.parentGroupId === undefined ? null : Number(group.parentGroupId),
    type: group.type,
    unitType: group.unitType ?? null,
    personnel: Number(group.personnel ?? 0),
    isDefault: Boolean(group.isDefault),
    branchKind: group.branchKind ?? null,
    ordinal: group.nameOrdinal ?? null
  }));
}

// Predlog naziva za nacrt: nova grupa (targetGroupId null) ili izmjena postojece.
function suggestGroupName(groups, draft, targetGroupId = null) {
  const nodes = toNamingNodes(groups);
  const draftNode = {
    parentId: draft.parentGroupId ? Number(draft.parentGroupId) : null,
    type: draft.type,
    unitType: draft.type === 'unit' ? draft.unitType ?? null : null,
    personnel: draft.type === 'unit' ? Number(draft.personnel ?? 0) : 0,
    isDefault: false
  };
  const id = targetGroupId === null ? DRAFT_NODE_ID : Number(targetGroupId);
  const merged = targetGroupId === null
    ? [...nodes, { ...draftNode, id, ordinal: null }]
    : nodes.map((node) => (node.id === id ? { ...node, ...draftNode, type: node.type } : node));
  return planArmyGroupNames(merged).get(String(id))?.templateName ?? '';
}

// Predlozi naziva novih jedinica pri pretvaranju jedinice u holding.
function suggestConversionUnitNames(groups, group, units) {
  if (!group) return [];
  const nodes = toNamingNodes(groups).map((node) => (node.id === Number(group.id) ? { ...node, type: 'holding' } : node));
  const drafts = units.map((unit, index) => ({
    id: `${DRAFT_NODE_ID}${index}`,
    parentId: Number(group.id),
    type: 'unit',
    unitType: unit.unitType ?? null,
    personnel: Number(unit.personnel ?? 0),
    isDefault: false,
    ordinal: null
  }));
  const plan = planArmyGroupNames([...nodes, ...drafts]);
  return drafts.map((draft) => plan.get(draft.id)?.templateName ?? '');
}

export { suggestConversionUnitNames, suggestGroupName };
