// Zone spremnosti grupa vojske (REQ-SW-267, REQ-SW-268):
// - reserve: podrazumevana grupa "Rezerva" sa celim podstablom,
// - formation: grupa oznacena kao rezervni sastav (i njeno podstablo), sa fazom prelaza,
// - active: sve ostalo.
// groupRows: redovi iz baze (parent_group_id, is_default, formation_status, formation_ready_turn)
// ili normalizovane grupe (parentGroupId, isDefault, formationStatus, formationReadyTurn).
const ARMY_ZONE = Object.freeze({ ACTIVE: 'active', RESERVE: 'reserve', FORMATION: 'formation' });
const FORMATION_STATUS = Object.freeze({ RESERVE: 'reserve', ENTERING: 'entering', LEAVING: 'leaving' });

function readParentId(row) {
  const parentId = row.parent_group_id ?? row.parentGroupId ?? null;
  return parentId === null ? null : Number(parentId);
}

function isDefaultGroup(row) {
  return Boolean(Number(row.is_default ?? (row.isDefault ? 1 : 0)));
}

function readFormationStatus(row) {
  const status = row.formation_status ?? row.formationStatus ?? null;
  return Object.values(FORMATION_STATUS).includes(status) ? status : null;
}

function readFormationReadyTurn(row) {
  const value = row.formation_ready_turn ?? row.formationReadyTurn ?? null;
  return value === null ? null : Number(value);
}

function buildChildrenByParent(groupRows) {
  const childrenByParent = new Map();
  for (const row of groupRows) {
    const parentId = readParentId(row);
    childrenByParent.set(parentId, [...(childrenByParent.get(parentId) ?? []), row]);
  }
  return childrenByParent;
}

const ACTIVE_ZONE = Object.freeze({ zone: ARMY_ZONE.ACTIVE, phase: null, readyTurn: null, ownerGroupId: null });

function resolveOwnZone(row, inherited) {
  if (inherited.zone === ARMY_ZONE.RESERVE) return inherited;
  if (isDefaultGroup(row)) return { zone: ARMY_ZONE.RESERVE, phase: null, readyTurn: null, ownerGroupId: Number(row.id) };
  if (inherited.zone === ARMY_ZONE.FORMATION) return inherited;
  const status = readFormationStatus(row);
  if (!status) return ACTIVE_ZONE;
  return {
    zone: ARMY_ZONE.FORMATION,
    phase: status === FORMATION_STATUS.RESERVE ? null : status,
    readyTurn: readFormationReadyTurn(row),
    ownerGroupId: Number(row.id)
  };
}

// Map groupId -> { zone, phase (entering | leaving | null), readyTurn, ownerGroupId }.
function resolveGroupZones(groupRows) {
  const ids = new Set(groupRows.map((row) => Number(row.id)));
  const childrenByParent = buildChildrenByParent(groupRows);
  const zones = new Map();
  const queue = groupRows
    .filter((row) => readParentId(row) === null || !ids.has(readParentId(row)))
    .map((row) => [row, ACTIVE_ZONE]);
  while (queue.length > 0) {
    const [row, inherited] = queue.shift();
    if (zones.has(Number(row.id))) continue;
    const zone = resolveOwnZone(row, inherited);
    zones.set(Number(row.id), zone);
    for (const child of childrenByParent.get(Number(row.id)) ?? []) queue.push([child, zone]);
  }
  return zones;
}

function resolveGroupZone(zones, groupId) {
  return zones.get(Number(groupId)) ?? ACTIVE_ZONE;
}

function resolveReserveGroupIdsFromRows(groupRows) {
  const zones = resolveGroupZones(groupRows);
  return new Set([...zones].filter(([, zone]) => zone.zone === ARMY_ZONE.RESERVE).map(([id]) => id));
}

export {
  ARMY_ZONE,
  FORMATION_STATUS,
  resolveGroupZone,
  resolveGroupZones,
  resolveReserveGroupIdsFromRows
};
