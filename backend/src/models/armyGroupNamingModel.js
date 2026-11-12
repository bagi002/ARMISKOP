import { MAX_ARMY_DEPTH } from '../../../shared/weapons/armyHierarchyPolicy.js';
import { planArmyGroupNames } from '../../../shared/weapons/unitNamingPolicy.js';

// Red simulation_army_groups -> cvor sablona naziva (REQ-SW-326).
function toNamingNode(row) {
  return {
    id: Number(row.id),
    parentId: row.parent_group_id === null || row.parent_group_id === undefined ? null : Number(row.parent_group_id),
    type: row.group_type,
    unitType: row.unit_type ?? null,
    personnel: Number(row.personnel ?? 0),
    isDefault: Boolean(Number(row.is_default ?? 0)),
    branchKind: row.branch_kind ?? null,
    ordinal: row.name_ordinal === null || row.name_ordinal === undefined ? null : Number(row.name_ordinal)
  };
}

// Prikaz (REQ-SW-329): rucni/automatski naziv, predlog sablona, nivo i dubina cvora.
function attachGroupNaming(groupsById, groupRows) {
  const plan = planArmyGroupNames(groupRows.map(toNamingNode));
  const rowById = new Map(groupRows.map((row) => [Number(row.id), row]));
  for (const group of groupsById.values()) {
    const entry = plan.get(String(group.id));
    group.nameIsAuto = Number(rowById.get(Number(group.id))?.name_is_auto ?? 0) === 1;
    group.nameOrdinal = entry?.ordinal ?? null;
    group.templateName = entry?.templateName ?? null;
    group.nameLevel = entry?.level ?? null;
    group.nameNumber = entry?.number ?? null;
    group.nameDepth = entry?.depth ?? null;
    group.canAddChild = group.type === 'holding' && entry ? entry.depth < MAX_ARMY_DEPTH : group.type === 'holding';
  }
}

export { attachGroupNaming, toNamingNode };
