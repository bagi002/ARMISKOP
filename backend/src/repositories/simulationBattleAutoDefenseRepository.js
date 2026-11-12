import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import {
  listArmyRowsForParticipants,
  listGroupRowsForArmies,
  listLockedGroupIds,
  listStackRowsForGroups
} from './simulationBattleEngagementQueries.js';

function ancestorIds(groupId, groupRowById) {
  const ids = [];
  let parentId = groupRowById.get(groupId)?.parent_group_id;
  while (parentId !== null && parentId !== undefined && !ids.includes(Number(parentId))) {
    ids.push(Number(parentId));
    parentId = groupRowById.get(Number(parentId))?.parent_group_id;
  }
  return ids;
}

// Automatska odbrana (REQ-SW-303): sve slobodne aktivne jedinice drzave sa naoruzanjem,
// bez Rezerve i rezervnog sastava. Nadredjena jedinica sa angazovanim potomkom se izostavlja,
// a potomak cija je nadredjena jedinica vec izabrana se ne navodi posebno.
async function listAutoDefenseGroupIds(simulationId, stateId) {
  const armyRows = await listArmyRowsForParticipants(simulationId, [Number(stateId)]);
  const groupRows = await listGroupRowsForArmies(simulationId, armyRows.map((row) => Number(row.id)));
  const groupRowById = new Map(groupRows.map((row) => [Number(row.id), row]));
  const zones = resolveGroupZones(groupRows);
  const activeUnitIds = groupRows
    .filter((row) => row.group_type === 'unit' && resolveGroupZone(zones, Number(row.id)).zone === ARMY_ZONE.ACTIVE)
    .map((row) => Number(row.id));
  const lockedIds = await listLockedGroupIds(activeUnitIds);
  const blockedIds = new Set(lockedIds);
  for (const lockedId of lockedIds) ancestorIds(lockedId, groupRowById).forEach((id) => blockedIds.add(id));
  const freeIds = activeUnitIds.filter((id) => !blockedIds.has(id));
  const stackedIds = new Set((await listStackRowsForGroups(simulationId, freeIds)).map((row) => Number(row.group_id)));
  const candidateIds = freeIds.filter((id) => stackedIds.has(id));
  const candidateSet = new Set(candidateIds);
  return candidateIds.filter((id) => !ancestorIds(id, groupRowById).some((ancestorId) => candidateSet.has(ancestorId)));
}

export { listAutoDefenseGroupIds };
