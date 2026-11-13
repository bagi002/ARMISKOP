function normalizeNonNegativeInteger(value) {
  const numericValue = Number(value);

  if (!Number.isInteger(numericValue) || numericValue < 0) {
    return 0;
  }

  return numericValue;
}

function normalizeArmyCategoryCounts(row) {
  return {
    smallArmsCount: normalizeNonNegativeInteger(row.small_arms_count),
    armoredVehicleCount: normalizeNonNegativeInteger(row.armored_vehicle_count),
    artilleryCount: normalizeNonNegativeInteger(row.artillery_count),
    tankCount: normalizeNonNegativeInteger(row.tank_count),
    pvoCount: normalizeNonNegativeInteger(row.pvo_count),
    helicopterCount: normalizeNonNegativeInteger(row.helicopter_count),
    airplaneCount: normalizeNonNegativeInteger(row.airplane_count)
  };
}

function resolveTotalWeaponCount(categoryCounts) {
  return Object.values(categoryCounts).reduce((total, value) => total + value, 0);
}

function normalizePoints(value) {
  const points = Number(value);
  return Number.isFinite(points) ? points : 0;
}

// Vojnici aktivnog i rezervnog sastava (REQ-SW-487).
function splitSoldiers(soldiers, formationSoldiers) {
  const total = normalizeNonNegativeInteger(soldiers);
  const formation = Math.min(total, normalizeNonNegativeInteger(formationSoldiers));
  return { activeSoldiers: total - formation, formationSoldiers: formation };
}

function normalizeArmyRow(row) {
  const categoryCounts = normalizeArmyCategoryCounts(row);

  return {
    id: row.id,
    simulationId: row.simulation_id,
    stateId: row.state_id,
    stateName: row.state_name ?? '',
    name: row.name,
    points: normalizePoints(row.points),
    personnel: normalizeNonNegativeInteger(row.personnel),
    soldiers: normalizeNonNegativeInteger(row.soldiers),
    ...splitSoldiers(row.soldiers, row.formation_soldiers),
    ...categoryCounts,
    totalWeaponCount: resolveTotalWeaponCount(categoryCounts),
    createdAt: row.created_at
  };
}

function normalizeArmyGroupRow(row) {
  const categoryCounts = normalizeArmyCategoryCounts(row);
  const parentGroupId = row.parent_group_id === null || row.parent_group_id === undefined ? null : Number(row.parent_group_id);

  return {
    id: row.id,
    simulationId: row.simulation_id,
    armyId: row.army_id,
    parentGroupId,
    type: row.group_type,
    name: row.name,
    isDefault: Boolean(Number(row.is_default ?? 0)),
    points: normalizePoints(row.points),
    ...categoryCounts,
    totalWeaponCount: resolveTotalWeaponCount(categoryCounts),
    createdAt: row.created_at
  };
}

function resolveParentGroupKey(parentGroupId) {
  return parentGroupId === null ? 'root' : String(parentGroupId);
}

function buildOrderedArmyGroups(groupRows) {
  const normalizedGroups = groupRows.map(normalizeArmyGroupRow).sort((left, right) => left.id - right.id);
  const groupsByParent = new Map();

  for (const group of normalizedGroups) {
    const parentKey = resolveParentGroupKey(group.parentGroupId);

    if (!groupsByParent.has(parentKey)) {
      groupsByParent.set(parentKey, []);
    }

    groupsByParent.get(parentKey).push(group);
  }

  const orderedGroups = [];
  const visitedGroupIds = new Set();

  function visitGroups(parentGroupId, depth) {
    const parentKey = resolveParentGroupKey(parentGroupId);
    const children = groupsByParent.get(parentKey) ?? [];

    for (const child of children) {
      if (visitedGroupIds.has(child.id)) {
        continue;
      }

      visitedGroupIds.add(child.id);
      orderedGroups.push({
        ...child,
        depth
      });
      visitGroups(child.id, depth + 1);
    }
  }

  visitGroups(null, 0);

  if (orderedGroups.length < normalizedGroups.length) {
    for (const group of normalizedGroups) {
      if (visitedGroupIds.has(group.id)) {
        continue;
      }

      orderedGroups.push({
        ...group,
        depth: 0
      });
    }
  }

  return orderedGroups;
}

function normalizeArmyDetails(armyRow, groupRows = []) {
  const normalizedArmy = normalizeArmyRow(armyRow);
  const groups = buildOrderedArmyGroups(groupRows);
  const defaultGroup = groups.find((group) => group.isDefault) ?? null;

  return {
    ...normalizedArmy,
    groups,
    defaultGroupId: defaultGroup?.id ?? null
  };
}

export { normalizeArmyDetails, normalizeArmyRow, splitSoldiers };
