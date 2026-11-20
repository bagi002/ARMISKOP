import {
  WEAPON_CATEGORY_ORDER,
  resolveArmedSoldiers,
  resolveDominantUnitTypes,
  resolveHoldingUnitType,
  resolveStaffingFill,
  resolveUnitCapacity,
  resolveUnitTypeLabel
} from '../../../shared/weapons/unitFormationPolicy.js';
import { normalizeEliteLevel } from '../../../shared/weapons/unitElitePolicy.js';
import { armyCategoryCountKeyByValue, armyCategoryLabelByValue } from './armyWeaponStackModel.js';

// Ljudstvo i kapacitet grupa za prikaz (REQ-SW-317, REQ-SW-318): jedinica ima svoje ljude i kapacitet,
// holding zbir ljudi i izvedeni tip.
function normalizeGroupStaffing(row) {
  return {
    unitType: row.unit_type ?? null,
    personnel: Math.max(0, Number(row.personnel ?? 0)),
    autoRefill: Boolean(Number(row.auto_refill ?? 0)),
    eliteLevel: normalizeEliteLevel(row.elite_level)
  };
}

function resolveCapacityRows(group) {
  const rifles = Number(group[armyCategoryCountKeyByValue.small_arms] ?? 0);
  const capacity = group.type === 'unit' && !group.isReserve ? resolveUnitCapacity(group.unitType, group.personnel, rifles) : null;
  if (!capacity) return null;
  return WEAPON_CATEGORY_ORDER.map((category) => {
    const current = Number(group[armyCategoryCountKeyByValue[category]] ?? 0);
    return {
      category,
      label: armyCategoryLabelByValue[category] ?? category,
      current,
      maximum: capacity[category],
      missing: Math.max(0, capacity[category] - current),
      excess: Math.max(0, current - capacity[category])
    };
  });
}

// Jedinica obicno nema djecu; ako ih ima (korumpirano stablo), saberi i njih (REQ-SW-541).
function collectUnits(groupsById, group) {
  const nested = group.childGroupIds.flatMap((childId) => {
    const child = groupsById.get(childId);
    return child ? collectUnits(groupsById, child) : [];
  });
  if (group.type === 'unit') return [group, ...nested];
  return nested;
}

// Popunjenost i dominantni tipovi za NATO oznaku (REQ-SW-333); kapacitet jedinica se racuna prvi.
function attachGroupStaffing(groupsById) {
  const unitsByGroupId = new Map();
  for (const group of groupsById.values()) {
    const units = collectUnits(groupsById, group);
    unitsByGroupId.set(group.id, units);
    group.totalPersonnel = units.reduce((sum, unit) => sum + unit.personnel, 0);
    // Vojnik je covjek sa puskom (REQ-SW-345).
    group.totalSoldiers = units.reduce((sum, unit) => sum + resolveArmedSoldiers(unit.personnel, unit[armyCategoryCountKeyByValue.small_arms] ?? 0), 0);
    group.effectiveUnitType = group.type === 'unit' ? group.unitType : resolveHoldingUnitType(units);
    group.effectiveUnitTypeLabel = resolveUnitTypeLabel(group.effectiveUnitType);
    group.dominantUnitTypes = resolveDominantUnitTypes(units);
    group.capacity = resolveCapacityRows(group);
  }
  for (const group of groupsById.values()) {
    group.fillRatio = resolveStaffingFill(unitsByGroupId.get(group.id).flatMap((unit) => unit.capacity ?? []));
  }
}

export { attachGroupStaffing, normalizeGroupStaffing };
